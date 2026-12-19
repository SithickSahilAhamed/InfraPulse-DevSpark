'use strict';
const queuePrefix=()=>['ip.outbox',project.id,account.id,''].join('.');
function queuedKeys(){try{return Object.keys(localStorage).filter(k=>k.startsWith(queuePrefix())).sort();}catch{return [];}}
let queueBusy=false,queueError='';
async function saveQueued(j,data){
 const offlineId=crypto.randomUUID(),captured=stamp();
 const payload={...data,uid:j.uid,rev:j.history.length,zone:j.site,offlineId,captured,op:'progress'};
 if(zone.strict&&data.photo)payload.geo=await getFix(zone);
 const id=queuePrefix()+captured+offlineId,key=await stageKey(),iv=crypto.getRandomValues(new Uint8Array(12)),enc=new TextEncoder();
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},key,enc.encode(JSON.stringify(payload))));
 let raw='';for(let i=0;i<cipher.length;i+=16384)raw+=String.fromCharCode(...cipher.subarray(i,i+16384));
 localStorage.setItem(id,JSON.stringify({iv:[...iv],cipher:btoa(raw)}));
 sheet.close();update('Saved on this device. Updates sync in order when connected.');syncOutbox();
}
async function readQueued(id){
 const obj=JSON.parse(localStorage.getItem(id)),key=await stageKey();
 const bytes=Uint8Array.from(atob(obj.cipher),s=>s.charCodeAt(0));
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(obj.iv),additionalData:new TextEncoder().encode(id)},key,bytes);
 return JSON.parse(new TextDecoder().decode(plain));
}
async function syncOutbox(){
 if(!shared||role!=='Vendor'||document.hidden||writing||queueBusy||sheet.open||!navigator.onLine||jobs[current]?.draft.busy)return;
 const ids=queuedKeys();if(!ids.length)return;
 queueBusy=true;
 try{
  for(const id of ids){
   const body=await readQueued(id);
   const {j}=findPackage(body.uid);
   if(!j||j.vendorId!==account.id||j.history.length!==body.rev||!active(j)){
    if(j?.updates?.some(u=>u.offlineId===body.offlineId)){localStorage.removeItem(id);continue;}
    throw Object.assign(Error('Work changed. Check the first queued update.'),{local:true});
   }
   if(writing||sheet.open)break;
   const res=await requestTeam({...body,zone:j.site,i:j.i,version:shared.version});
   localStorage.removeItem(id);queueError='';await adopt(res);
  }
 }catch(error){queueError=friendlyError(error);}
 finally{queueBusy=false;const out=$('#syncState');if(out)out.textContent=queueStatus();const summary=$('#queueBadge');if(summary)summary.textContent=queueStatus();}
}
function queueStatus(){
 const count=queuedKeys().length;
 return count+' queued · '+(!navigator.onLine?'Offline':queueBusy?'Sending':count&&queueError?queueError:'Sync enabled');
}
function kitPanel(){
 return deskHeading('Field kit','Keep this workspace open when you lose connectivity. Offline updates need this browser and the same vendor link.',false)+
 `<div class="kitColumns"><article><h3>Device check · ${esc(zone.code)}</h3><p>${esc(zone.name)} · ${zone.radius} m boundary</p>
 <p id="gpsResult" role="status">Test your current GPS distance and accuracy. The test stays on your device.</p><button id="gpsTrial">Test location</button></article>
 <article><h3>Daily evidence outbox</h3><p id="syncState" role="status">${esc(queueStatus())}</p>
 <p>Encrypted drafts sync in capture order while signed in. Sync within 7 days. Device timestamps are marked separately.</p><button id="sendQueue">Sync now</button></article></div>
 <h3>Field assignments</h3>${tableBox(['Site','Work','Status','Action'],allWork().filter(j=>j.vendorId===account.id).map(j=>`<tr><td>${esc(j.site)}</td><td>${esc(j.name)}</td><td>${esc(j.state)}</td><td>${workJump(j.uid)}</td></tr>`))}
 <div id="localQueue"></div>`;
}
async function kitControls(){
 $('#gpsTrial').onclick=async e=>{
  const node=$('#gpsResult'),b=e.target;b.disabled=true;node.textContent='Requesting a fresh fix…';
  try{node.textContent=(await getFix(zone)).msg+' · '+istDate(stamp());}catch(err){node.textContent=err.message;}finally{b.disabled=false;}
 };
 $('#sendQueue').onclick=async()=>{await syncOutbox();renderDesk();};
 const node=$('#localQueue');
 for(const id of queuedKeys()){
  const data=await readQueued(id).catch(()=>null);if(!node.isConnected)return;
  const row=document.createElement('div');row.className='logLine';
  row.innerHTML=data?`<b>${esc(data.zone)} · ${istDate(data.captured)} · ${data.percent}%</b><p>${esc(data.note)} · ${data.photo?'Photo attached':'Text only'}</p>`:'<p>This browser could not open the entry.</p>';
  const b=document.createElement('button');b.textContent='Discard from device';row.append(b);node.append(row);
  b.onclick=()=>{if(!queueBusy&&confirm('Remove this unsent update from this device?')){localStorage.removeItem(id);renderDesk();}};
 }
}
window.addEventListener('online',syncOutbox);
setInterval(syncOutbox,12000);
let receiptSync=false;
async function syncStages(){
 if(!shared||role!=='Vendor'||receiptSync||writing||document.hidden||!navigator.onLine||sheet.open)return;
 receiptSync=true;
 try{
  for(const j of allWork()){
   const d=j.draft;
   if(j.vendorId!==account.id||!active(j)||!d?.stamps||d.busy)continue;
   for(const [side,record] of d.stamps.entries()){
    if(!record?.pending)continue;
    try{
     const saved=await requestTeam({op:'capture',zone:j.site,i:j.i,side,geo:record.geo,digest:record.digest,offlineStage:true,source:record.geo.source,captured:record.at,uid:j.uid,rev:j.history.length});
     if(d.stamps[side]!==record)continue;
     d.stamps[side]=saved;
     if(jobs[current]?.uid===j.uid&&!d.busy&&deskState.tab==='work')update('Photo receipt synced. Check location again before submitting.');
    }catch(e){if(jobs[current]?.uid===j.uid)notice(friendlyError(e),true);break;}
   }
  }
 }finally{receiptSync=false;}
}
window.addEventListener('online',syncStages);
setInterval(syncStages,9000);
