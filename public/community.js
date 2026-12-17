'use strict';
(()=>{
const [, ,id,key,area]=location.pathname.split('/');
const $=id=>document.getElementById(id),d=$('dialog'),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let ta=false,data,zone,map,circle,loading=false,watch,serial=0;
const t=(a,b)=>ta?b:a;
const terms={'Scheduled':'திட்டமிடப்பட்டது','In progress':'பணி நடக்கிறது','Completed':'முடிந்தது','Warranty':'உத்தரவாதக் காலம்','Archived':'முடிவுற்றது','Verified':'சரிபார்க்கப்பட்டது','Active':'பணி நடக்கிறது','Rework':'திருத்தப் பணி','In review':'ஆய்வில்','Safety':'பாதுகாப்பு','Quality':'தரம்','Delay':'தாமதம்','Damage':'சேதம்','Other':'மற்றவை','Held':'நிறுத்தப்பட்டது','Pending':'நிலுவை','Recorded':'பதிவானது','Crew delay':'பணியில் தாமதம்','Past scheduled end':'காலக்கெடு கடந்தது','Waiting for sign-off':'ஒப்புதலுக்காகக் காத்திருக்கிறது'};
const term=s=>esc(ta?terms[s]||s:s);
const time=s=>new Date(s).toLocaleString(ta?'ta-IN':'en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST';
async function api(op,input={}){
 const res=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id,key,...input})});
 const value=await res.json();if(!res.ok)throw Error(value.error);return value;
}
function fail(e){
 const errors={'Invalid or expired demo code.':'குறியீடு தவறானது அல்லது காலாவதியானது.','Demo code already used.':'குறியீடு ஏற்கனவே பயன்படுத்தப்பட்டது.','Tracking code not found on this project.':'இந்தத் திட்டத்தில் குறியீடு இல்லை.','An open report already has that description or photo.':'இதே படம் அல்லது விவரம் உள்ள புகார் ஏற்கனவே நிலுவையில் உள்ளது.','Add a short description of the issue.':'புகாரைப் பற்றி எழுதவும்.','A new revision is available. Refresh the activity.':'புதிய பதிப்பு உள்ளது. பக்கத்தைப் புதுப்பிக்கவும்.'};
 const el=d.open?$('error'):$('alert');
 el.textContent=(ta&&errors[e.message])||e.message||t('Check your connection.','இணைப்பைச் சரிபார்க்கவும்.');
 if(d.open)el.scrollIntoView({block:'nearest'});
}
function modal(title,body){
 ++serial;clearInterval(watch);
 d.innerHTML=`<div class="flex"><h2 id="dialogTitle">${title}</h2><button id="close">${t('Close','மூடு')} ×</button></div>${body}<div id="error" role="alert" class="err"></div>`;
 if(!d.open)d.showModal();
 d.scrollTop=0;$('close').onclick=()=>d.close();
}
d.onclose=()=>{serial++;clearInterval(watch);refresh();};
async function refresh(){
 if(loading||d.open)return;
 loading=true;
 try{
  const fresh=await api('publicView');
  if(d.open)return;
  $('alert').textContent='';
  if(JSON.stringify(data)===JSON.stringify(fresh))return;
  data=fresh;zone=data.zones.find(z=>z.qr===(zone?.qr||area))||data.zones[0];
  render();
 }catch(e){if(!data){$('summary').textContent=t('This board is unavailable. Check the QR code.','இந்தப் பலகை கிடைக்கவில்லை.');document.querySelector('aside').hidden=true;}fail(e);}
 finally{loading=false;}
}
function render(){
 document.querySelector('aside').hidden=false;
 const p=data;
 $('summary').innerHTML=`<div class="flex"><b>${p.rehearsal?t('REHEARSAL','மாதிரி'):t('PUBLIC WORKS','பொதுப்பணி')} · ${id.slice(0,8).toUpperCase()}</b><span class="tag">${term(p.status)}</span></div>
 <h1>${esc(p.title)}</h1><p>${esc(p.road)} · PIN ${esc(p.pin)}${p.department?' · '+esc(p.department):''}${p.budget!=null?' · '+t('Budget','மதிப்பீடு')+' ₹'+p.budget.toLocaleString('en-IN'):''}</p>
 <div class="flex"><span>${t('Project milestones verified','சரிபார்த்த பணிகள்')}</span><b>${p.progress}%</b></div><progress max="100" value="${p.progress}"></progress>
 <small>${t('Last update','கடைசிப் புதுப்பிப்பு')} · ${time(p.updated)}</small>`;
 const active=zone.status!=='Archived';
 $('tools').innerHTML=`<div class="flex"><select aria-label="${t('Work zone','பணிப் பகுதி')}" id="areas">${p.zones.map(z=>`<option value="${z.qr}" ${z===zone?'selected':''}>${z.code} · ${esc(z.name)}</option>`).join('')}</select>
 ${active?`<button id="report" class="primary">${t('Report an issue','புகார் அளிக்க')}</button>`:''}
 <button id="track">${t('Track report','புகார் நிலை')}</button></div>`;
 $('areas').onchange=e=>{zone=p.zones.find(z=>z.qr===e.target.value);render();};
 if(active)$('report').onclick=()=>report(zone.jobs.find(j=>j.state==='Active')||zone.jobs[0]);
 $('track').onclick=()=>track();
 $('work').innerHTML=`<div class="flex" id="zoneHeadline"><h2>${t('Work in','பணிப் பகுதி')} ${zone.code}</h2><span class="tag">${term(zone.status)} · ${zone.progress}%</span></div>
 ${zone.until?`<small>${t('Warranty ends','உத்தரவாத முடிவு')} · ${time(zone.until)}</small>`:''}
 ${active?'':`<p class="hint">${t('Archived · Reporting closed. Existing reports are still trackable.','புதிய புகார்கள் மூடப்பட்டன. பழைய புகார்களின் நிலையை அறியலாம்.')}</p>`}
 ${zone.jobs.map((j,i)=>`<article><div class="flex"><h3>${i+1} · ${esc(j.name)}</h3><span class="tag ${j.approved?'good':''}">${term(j.state)}</span></div>
 <p>${j.vendor?esc(j.vendor)+'<br>':''}${esc(j.shift)}${j.daily?' · '+t('Daily shift','தினசரி நேரம்'):''}</p>
 ${j.approved?`<small>${t('Inspector signed off','ஆய்வாளர் ஒப்புதல்')} · ${time(j.approved)}</small>`:j.percent!=null?`<small>${t('Crew progress','பணி முன்னேற்றம்')} · ${j.percent}%</small>`:''}
 ${j.delay?`<p><span class="tag warm">${term(j.delay)}</span></p>`:''}
 ${j.held&&!j.pay?`<small>${t('On hold for investigation','ஆய்விற்காக நிறுத்தப்பட்டுள்ளது')}</small>`:''}
 ${j.pay?`<small>${t('Simulated payment','மாதிரிக் கட்டணம்')} · ${term(j.pay)}</small>`:''}
 <div class="actions">${j.photos?`<button data-pair="${i}">${t('Before & after','முன் மற்றும் பின்')}</button>`:''}
 ${active?`<button data-file="${i}">${t('Report with photo','படத்துடன் புகார்')}</button>`:''}</div></article>`).join('')}`;
 $('place').innerHTML=`<h3>${zone.code} · ${esc(zone.name)}</h3><p>${zone.lat.toFixed(5)}, ${zone.lon.toFixed(5)} · ${zone.radius} m</p><small>${t('The circle marks the work area. Stay outside barriers and take photos only from a safe public location.','வட்டம் பணிப் பகுதியைக் குறிக்கிறது. தடுப்புகளைத் தாண்டாமல் பாதுகாப்பான இடத்திலிருந்து படம் எடுக்கவும்.')}</small>`;
 if(!window.L){$('map').hidden=true;return;}
 if(!map){
  map=L.map('map',{scrollWheelZoom:false,attributionControl:false});
  L.control.attribution({prefix:false}).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 }
 if(circle)circle.remove();
 circle=L.circle([zone.lat,zone.lon],{radius:zone.radius,color:'#047561',fillOpacity:.19}).addTo(map);
 map.fitBounds(circle.getBounds(),{padding:[20,20],maxZoom:18,animate:false});
}
$('language').onclick=()=>{ta=!ta;document.documentElement.lang=ta?'ta':'en';$('language').textContent=ta?'English':'தமிழ்';if(data)render();};
const target=j=>({area:zone.qr,uid:j.uid,rev:j.rev});
async function photos(j){
 const r=await api('publicPhotos',target(j));
 return {illustrated:r.images.includes('illustration'),images:r.images.map((src,i)=>src==='illustration'?roadScene(r.scene+i,r.rev>1):src)};
}
const shot=(src,label)=>`<div><b>${label}</b><img class="shot" alt="${label}" src="${esc(src)}"></div>`;
$('work').onclick=async e=>{
 const {pair,file}=e.target.dataset;
 if(file!=null)return report(zone.jobs[file]);
 if(pair==null)return;
 const j=zone.jobs[pair];
 modal(esc(j.name),'<div id="approved">…</div>');const el=$('approved');
 try{
  const {images,illustrated}=await photos(j);
  el.innerHTML=`<p>${illustrated?t('Rehearsal illustration','மாதிரிப் படம்'):t('Approved photos','அங்கீகரிக்கப்பட்ட படங்கள்')} · ${t('Revision','பதிப்பு')} ${j.rev}</p><div class="photos">${shot(images[0],t('Before','முன்'))}${shot(images[1],t('After','பின்'))}</div>`;
  if(zone.status!=='Archived'){const a=document.createElement('button');a.className='primary';a.textContent=t('Compare my photo','என் படத்தை ஒப்பிடுக');a.onclick=()=>report(j);el.append(a);}
 }catch(e){el.textContent=e.message;}
};
async function compress(src){
 const image=new Image();image.src=src;await image.decode();
 const c=document.createElement('canvas');
 for(const size of [1280,960,720,480]){
  const scale=Math.min(1,size/Math.max(image.width,image.height));
  c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));
  c.getContext('2d').drawImage(image,0,0,c.width,c.height);
  const jpeg=c.toDataURL('image/jpeg',.76);if(jpeg.length<250000)return jpeg;
 }
 throw Error(t('Choose a smaller image.','சிறிய படத்தைத் தேர்வு செய்க.'));
}

function report(initial){
 let j=initial,photo,geo,challenge,turn=0,busy=false;
 modal(t('Report an issue','புகார் அளிக்க'),`<form id="complaint">
 <small>${esc(zone.name)} · ${t('Do not include names, faces, vehicle plates or contact details.','பெயர்கள், முகங்கள், வாகன எண்கள் அல்லது தொடர்பு விவரங்களைச் சேர்க்க வேண்டாம்.')}</small>
 <label>${t('Activity','பணி')}<select id="job">${zone.jobs.map((o,i)=>`<option value="${i}" ${j===o?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>
 <label>${t('Issue','வகை')}<select id="category">${['Quality','Safety','Delay','Damage','Other'].map(c=>`<option value="${c}">${term(c)}</option>`).join('')}</select></label>
 <label>${t('What did you see and where?','எங்கு என்ன பார்த்தீர்கள்?')}<textarea required minlength="6" maxlength="600" rows="2" id="reason"></textarea></label>
 <label>${t('Add photo · Optional','படம் · விருப்பம்')}<input type="file" id="photo" accept="image/jpeg,image/png,image/webp"></label>
 <div class="actions">${data.rehearsal?`<button type="button" id="sample">${t('Try sample photo','மாதிரிப் படம்')}</button>`:''}<button type="button" id="gps">${t('Attach GPS distance','தூரம் சேர்க்க')}</button></div><small id="loc"></small>
 <div id="preview"></div><label id="permission" hidden><input type="checkbox" id="consent">${t('I can share this compressed photo with the inspector. It will stay private.','இந்தப் படத்தை ஆய்வாளருடன் தனிப்பட்ட முறையில் பகிர அனுமதிக்கிறேன்.')}</label>
 <small>${t('The project manager and inspector can read your report. Location sharing is optional. Only distance and accuracy are saved.','மேலாளரும் ஆய்வாளரும் புகாரைப் பார்க்க முடியும். இருப்பிடம் விருப்பமானது. தூரம் மற்றும் துல்லியம் மட்டும் சேமிக்கப்படும்.')}</small>
 <div class="hint">${t('Demo code · 5 minutes · No SMS or identity check','மாதிரிக் குறியீடு · 5 நிமிடங்கள் · SMS அல்லது அடையாளச் சோதனை இல்லை')}<div class="flex"><b id="demo">…</b><button type="button" id="resend">${t('New code','புதிய குறியீடு')}</button></div>
 <label>${t('Enter the six digits above','மேலுள்ள ஆறு இலக்கங்கள்')}<input id="code" inputmode="numeric" pattern="[0-9]{6}" required maxlength="6" autocomplete="off"></label></div>
 <button class="primary" id="send">${t('Submit report','புகாரை அனுப்புக')}</button></form>`);
 const form=$('complaint');
 async function code(){
  const display=$('demo'),chosen=j;$('error').textContent='';
  challenge=null;$('code').value='';display.textContent='…';
  try{
   const result=await api('publicCode',target(j));
   if(chosen===j&&form.isConnected){challenge=result;display.textContent=result.code;}
  }catch(e){if(form.isConnected)fail(e);}
 }
 $('resend').onclick=code;code();
 $('job').onchange=()=>{j=zone.jobs[+$('job').value];code();preview();};
 $('gps').onclick=()=>{
  const out=$('loc');out.textContent='…';
  const skip=()=>out.textContent=t('GPS unavailable. You can continue.','இருப்பிடம் கிடைக்கவில்லை. தொடரலாம்.');
  if(!navigator.geolocation)return skip();
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
   geo={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy};
   out.textContent=Math.round(L.latLng(geo.lat,geo.lon).distanceTo([zone.lat,zone.lon]))+' m · ±'+Math.ceil(c.accuracy)+' m';
  },skip,{enableHighAccuracy:true,timeout:9000});
 };
 function preview(){
  turn++;
  const el=$('preview');el.replaceChildren();
  $('permission').hidden=!photo;$('consent').required=!!photo;
  if(!photo)return;
  el.innerHTML=shot(photo,t('Your photo','உங்கள் படம்'))+`<div class="actions">${j.photos?`<button type="button" id="ai">${t('Compare with AI','AI மூலம் ஒப்பிடுக')}</button>`:''}<button type="button" id="remove">${t('Remove photo','படத்தை நீக்கு')}</button></div><div id="output" class="result" role="status"></div>`;
  $('remove').onclick=()=>{photo=null;$('photo').value='';preview();};
  if(!j.photos){$('output').textContent=t('No approved public photo yet. The inspector can compare privately once evidence is available.','அங்கீகரிக்கப்பட்ட படம் இல்லை. ஆதாரம் கிடைத்ததும் ஆய்வாளர் தனியாக ஒப்பிடலாம்.');return;}
  $('ai').onclick=async e=>{
   const n=turn,button=e.currentTarget,out=$('output');button.disabled=true;out.textContent='…';
   try{
    const pair=await photos(j);if(n!==turn||!form.isConnected)return;
    el.querySelector('div').outerHTML=`<div class="photos">${shot(pair.images[1],pair.illustrated?t('Vendor illustration','மாதிரிப் படம்'):t('Vendor after','பணி முடிந்த பின்'))}${shot(photo,t('Your photo','உங்கள் படம்'))}</div>`;
    await compareImages(pair.images[1],photo,out,ta);
   }catch(e){out.textContent=e.message;button.disabled=false;}
  };
 }
 async function pick(file){
  const sample=!file,src=sample?roadScene(.42):URL.createObjectURL(file);
  $('error').textContent='';$('consent').checked=false;photo=null;preview();busy=true;
  const n=turn;
  try{
   if(file?.size>15000000)throw Error();
   const result=await compress(src);
   if(n===turn&&form.isConnected){photo=result;preview();}
  }catch{if(form.isConnected)fail(Error(t('Choose a readable photo under 15 MB.','15 MB க்குக் குறைவான தெளிவான படத்தைத் தேர்ந்தெடுக்கவும்.')));}
  finally{busy=false;if(!sample)URL.revokeObjectURL(src);}
 }
 $('photo').onchange=e=>{if(e.target.files[0])pick(e.target.files[0]);};
 if($('sample'))$('sample').onclick=()=>{$('photo').value='';pick();};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!challenge)return fail(Error(t('Wait for the photo or request a new code.','படத்திற்குக் காத்திருக்கவும் அல்லது புதிய குறியீட்டைப் பெறவும்.')));
  const submit=$('send');submit.disabled=true;submit.textContent=t('Saving…','சேமிக்கிறது…');$('close').disabled=true;d.oncancel=ev=>ev.preventDefault();$('error').textContent='';
  try{
   const result=await api('publicReport',{...target(j),...challenge,code:$('code').value,category:$('category').value,reason:$('reason').value.trim(),photo,geo,consent:$('consent').checked});
   track(result.ticket,result.id);
  }catch(err){fail(err);submit.disabled=false;submit.textContent=t('Submit report','புகாரை அனுப்புக');}finally{d.oncancel=null;$('close').disabled=false;}
 };
}
function track(ticket='',ref=''){
 modal(ref?t('Report received','புகார் பெறப்பட்டது')+' · '+esc(ref):t('Track report','புகார் நிலை'),`<p>${t('Keep this code private. Save it and return to the project QR to check your report.','குறியீட்டைப் பாதுகாப்பாகச் சேமிக்கவும். இதே QR மூலம் நிலையை அறியலாம்.')}</p>
 <form id="lookup"><label>${t('Private tracking code','தனிப்பட்ட குறியீடு')}<input required id="ticket" autocomplete="off" value="${esc(ticket)}" maxlength="32"></label>
 <div class="actions"><button class="primary">${t('Check status','நிலை அறிக')}</button><button type="button" id="copy">${t('Copy code','நகலெடுக்க')}</button></div></form><div id="timeline" class="result" role="status"></div>`);
 const token=$('ticket'),out=$('timeline');
 $('copy').onclick=async e=>{const button=e.currentTarget;try{await navigator.clipboard.writeText(token.value);button.textContent=t('Copied','நகலெடுக்கப்பட்டது');}catch{token.select();}};
 async function lookup(){
  const ticket=token.value.trim();if(!ticket)return;
  try{
   const r=await api('publicTrack',{ticket});if(!out.isConnected||ticket!==token.value.trim())return;
   $('error').textContent='';
   out.textContent=[r.id+' · '+r.zone+' · '+r.name,t('Received','பெறப்பட்டது')+' · '+time(r.at),r.hold&&t('Investigation opened','ஆய்வு தொடங்கியது')+' · '+time(r.hold),r.ordered&&t('Correction ordered','திருத்தம் கோரப்பட்டது')+' · '+time(r.ordered),r.escalated&&t('Escalated for review','மேலாய்வுக்கு அனுப்பப்பட்டது'),r.closed?t('Resolved','தீர்வு காணப்பட்டது')+' · '+time(r.closed):r.ordered?t('Awaiting reinspection','மறு ஆய்வு நிலுவை'):r.hold?t('Under investigation','ஆய்வில்'):t('Awaiting inspector','ஆய்வாளர் பரிசீலனைக்காக')].filter(Boolean).join('\n');
   if(r.feedback)out.append(document.createTextNode('\n'+(r.feedback==='resolved'?t('You confirmed the resolution','தீர்வை உறுதி செய்தீர்கள்'):t('You requested a second review','மறுஆய்வு கோரினீர்கள்'))));
   if(r.closed&&!r.feedback){
    clearInterval(watch);
    const f=document.createElement('form');
    f.innerHTML=`<label>${t('Did this resolve your report?','பிரச்சினை தீர்ந்ததா?')}<select required><option value="">${t('Choose','தேர்வு செய்க')}</option><option value="resolved">${t('Yes, resolved','ஆம், தீர்ந்தது')}</option><option value="recheck">${t('No, request reinspection','இல்லை, மீண்டும் ஆய்வு செய்யவும்')}</option></select></label><label>${t('Feedback for the review team','ஆய்வுக் குழுவிற்கான கருத்து')}<textarea required maxlength="360"></textarea></label><button class="primary">${t('Send feedback','கருத்தை அனுப்பு')}</button>`;
    out.append(f);
    f.onsubmit=async e=>{e.preventDefault();f.querySelector('button').disabled=true;
     try{await api('publicFeedback',{ticket,answer:f.querySelector('select').value,note:f.querySelector('textarea').value.trim()});if(out.isConnected)begin();}
     catch(err){fail(err);f.querySelector('button').disabled=false;}
    };
   }
  }catch(e){if(out.isConnected){out.textContent='';fail(e);}}
 }
 function begin(){clearInterval(watch);lookup();watch=setInterval(lookup,10000);}
 $('lookup').onsubmit=e=>{e.preventDefault();begin();};token.oninput=()=>{clearInterval(watch);out.textContent='';};
 if(ticket)begin();
}
refresh();setInterval(()=>{if(!document.hidden)refresh();},10000);
})();
