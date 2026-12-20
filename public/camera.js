'use strict';
function captureInfo(record,i){
 const s=record.stamps?.[i],g=s?.geo;
 if(!record.images?.[i])return '';
 if(record.images[i].startsWith('data:image/svg'))return '<p class="captureInfo">Sample · No camera verification</p>';
 const isCamera=g?.source==='camera';
 const points=isCamera&&Number.isFinite(g.lat)&&Number.isFinite(g.lon)?`<span>${g.lat.toFixed(6)}, ${g.lon.toFixed(6)}</span>`:'';
 const result=!g?'No geotag':(g.ok?'Inside zone':'Outside or uncertain')+' · ±'+Math.ceil(g.accuracy)+' m';
 const fingerprint=record.fingerprints?.[i]||s?.digest;
 const proof=!shared?'Device record only':s?.pending?'Receipt pending':s&&record.rev?'Photo matches receipt':s?'Receipt issued':record.rev?'Upload fingerprint recorded':'No capture receipt';
 return `<div class="captureInfo"><strong>${isCamera?'In-app camera':'File upload'}</strong>
 <span>${isCamera?'Captured':'Added'} · ${local(g?.captured||record.times[i])}</span>
 ${isCamera?'<span>'+ (g.tilt?'Pitch '+esc(String(g.tilt.pitch))+'° · Roll '+esc(String(g.tilt.roll))+'°':'Orientation unavailable')+' · Device reported</span>':''}
 ${g?.keyId?'<span>Enrolled security key · User verified</span>':''}
 ${points}<span>${esc(result)}</span>
 ${s&&shared&&!s.pending?'<span>Server · '+local(s.at)+'</span>':''}
 <span>${esc(proof)}</span>
 ${fingerprint?'<span class="digest">SHA-256 · '+esc(fingerprint.slice(0,14))+'…</span>':''}</div>`;
}
function captureTools(d,i,side){
 const earlier=i&&!d.stamps?.[i-1]?.geo?.source;
 const disabled=d.busy||earlier;
 return `<button type="button" class="cameraButton primary" data-capture-stage="${i}" ${disabled?'disabled':''}>${icon('camera')}<span>${d.stamps?.[i]?.geo?.source==='camera'?'Retake photo':'Take photo'}</span></button>
 ${earlier?'<small>Capture '+esc(reviewLabels[i-1])+' first.</small>':''}
 ${shared&&project.cameraRequired?'':`<label class="uploadChoice">Upload a file<input aria-label="${side}" type="file" data-side="${i}" accept="image/jpeg,image/png,image/webp" ${d.busy?'disabled':''}></label>`}`;
}
function captureNotes(){
 return '<aside class="captureNote"><b>Photo verification</b><p>Take Before, During and After photos in the app. Each shot records device time, GPS and accuracy. The server checks the zone, stage order and image fingerprint for shared camera submissions.</p><p>Uploads show when they were added. Their original capture time and location are unknown. Matching fingerprints confirm the submitted JPEG matches the recorded frame. Inspectors still need to check the scene.</p></aside>';
}
function cameraFrame(video){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 if(!video.videoWidth||!video.videoHeight)throw Error('Wait for a live camera preview.');
 // Freeze a single frame. Store and analyse the same JPEG that the server fingerprints.
 const src=document.createElement('canvas');src.width=video.videoWidth;src.height=video.videoHeight;
 src.getContext('2d').drawImage(video,0,0);
 for(const size of [1600,1280,960,720,480,360]){
  const scale=Math.min(1,size/Math.max(src.width,src.height));
  c.width=Math.round(scale*src.width);c.height=Math.round(scale*src.height);
  ctx.drawImage(src,0,0,c.width,c.height);
  const jpeg=c.toDataURL('image/jpeg',.84);
  if(jpeg.length<250000)return jpeg;
 }
 throw Error('Unable to encode this frame. Try again.');
}
async function captureStage(side){
 const j=jobs[current],d=j?.draft,z=zone;
 if(!permitted('pair')||!j||!active(j)||d.busy||![0,1,2].includes(side))return;
 if(side&&d.stamps?.[side-1]?.geo?.source!=='camera')return notice('Use the camera for Before, During and After in order.',true);
 openSheet(reviewLabels[side]+' · '+esc(j.name),`<div id="cameraPanel">
 <video autoplay playsinline muted aria-label="Live camera preview"></video>
 <p>Only the photo you take is saved. Allow the camera and GPS. The inspector can see capture coordinates and time. The public board does not show these coordinates.</p>
 ${shared&&project.deviceRequired?'<p>Use the enrolled security key to confirm each capture. Stay online.</p>':''}
 <button type="button" id="tiltOpt">Include device tilt</button>
 <p id="tiltStatus" class="small">Optional · Share pitch and roll with this photo. Browser readings are not hardware attestation.</p>
 <p id="cameraStatus"  role="status">Opening camera…</p>
 <div class="flex between"><button type="button" data-act="closeSheet">Cancel</button><button type="button" class="primary" id="shutter" disabled>Take photo</button></div></div>`);
 const video=$('#cameraPanel video'),message=$('#cameraStatus'),button=$('#shutter');
 let stream,closed=false,tilt;
 const tiltStatus=$('#tiltStatus'),opt=$('#tiltOpt');
 function readTilt({beta,gamma}){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
  tilt={pitch:Math.round(beta),roll:Math.round(gamma),time:performance.now()};
  tiltStatus.textContent='Pitch '+tilt.pitch+'° · Roll '+tilt.roll+'°';
 }
 opt.onclick=async()=>{
  try{
   if(!window.DeviceOrientationEvent||DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error();
   if(closed)return;
   window.addEventListener('deviceorientation',readTilt);
   opt.hidden=true;tiltStatus.textContent='Waiting for sensor · You can still capture without tilt.';
  }catch{tiltStatus.textContent='Tilt unavailable. Camera and GPS remain available.';}
 };
 const stop=()=>{stream?.getTracks().forEach(track=>track.stop());video.srcObject=null;};
 const cleanup=()=>{closed=true;window.removeEventListener('deviceorientation',readTilt);stop();window.removeEventListener('pagehide',cleanup);document.removeEventListener('visibilitychange',hide);};
 const hide=()=>{if(document.hidden&&sheet.open&&video.isConnected)sheet.close();};
 window.addEventListener('pagehide',cleanup);document.addEventListener('visibilitychange',hide);
 sheet.addEventListener('close',cleanup,{once:true});
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('No camera available');
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
  if(closed||!video.isConnected||!sheet.open){stop();return;}
  video.srcObject=stream;await video.play();button.disabled=false;
  message.textContent='Frame the work area. GPS will be checked when you take the photo.';
 }catch{stop();message.textContent='Camera unavailable. Allow camera access in your browser, then reopen this screen on a device with a camera.';}
 button.onclick=async()=>{
  if(closed||d.busy||jobs[current]!==j||j.draft!==d)return;
  button.disabled=d.busy=true;
  try{
   const angle=tilt&&performance.now()-tilt.time<2000?{pitch:tilt.pitch,roll:tilt.roll}:null;
   const captured=stamp(),jpeg=cameraFrame(video);
   message.textContent='Recording time and checking GPS…';
   const geo=await getFix(z,!z.strict);
   if(closed||!sheet.open||!video.isConnected)return;
   if(Math.abs(Date.parse(geo.at)-Date.parse(captured))>30000)throw Error('Location reading is too old. Retake the photo.');
   if(d.images.some((x,i)=>i!==side&&x===jpeg))throw Error('Duplicate frame. Capture a different view.');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(jpeg))),x=>x.toString(16).padStart(2,'0')).join('');
   if(angle)geo.tilt=angle;
   const point={...geo,source:'camera',captured};
   let proof={geo:point,at:captured,digest};
   if(shared){
    try{
     const input={op:'capture',zone:z.code,i:j.i,side,geo,digest,source:'camera',captured};
     proof=await requestTeam(input);
     if(proof.challenge){
      message.textContent='Confirm this photo with your enrolled security key…';
      try{
       if(!window.PublicKeyCredential?.parseRequestOptionsFromJSON)throw Error();
       const publicKey=PublicKeyCredential.parseRequestOptionsFromJSON({
        challenge:proof.challenge,allowCredentials:[{type:'public-key',id:proof.id}],
        userVerification:'required',timeout:75000
       });
       const credential=await navigator.credentials.get({publicKey});
       proof=await requestTeam({...input,issued:proof.issued,assertion:credential.toJSON()});
      }catch(error){
       if(error.status)throw error;
       throw Object.assign(Error('Device confirmation incomplete. Use a supported browser and the enrolled key.'),{status:403});
      }
     }
    }
    catch(e){
     if(e.status)throw e;
     if(project.deviceRequired||!z.strict)throw Error('Connect to the network and retake the photo.');
     proof.pending=true;
    }
   }
   if(closed||!sheet.open||!video.isConnected||j.draft!==d)return;
   d.stamps??=[];d.previews??=[];
   for(let k=side;k<3;k++){d.images[k]=null;d.stamps[k]=null;d.previews[k]=null;d.times[k]=null;}
   d.images[side]=d.previews[side]=jpeg;d.times[side]=captured;d.stamps[side]=proof;
   Object.assign(d,{geo,illustrated:false,analysis:null,results:null,tools:null,quality:null,screen:null,error:false,msg:'',busy:false});
   stop();sheet.close();update('Photo saved · '+local(captured)+' · '+geo.msg);if(d.images.every(Boolean))queueMicrotask(runAI);
  }catch(e){message.textContent=e.message||'Could not capture photo. Try again.';}
  finally{d.busy=false;button.disabled=false;}
 };
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-capture-stage]');
 if(btn&&!btn.disabled)captureStage(Number(btn.dataset.captureStage));
});
