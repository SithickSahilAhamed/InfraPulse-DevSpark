'use strict';
const $ = selector => document.querySelector(selector);
const paths = {
  Planner:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',
  Vendor:'M3 16v-3a9 9 0 0 1 6-8m6 0a9 9 0 0 1 6 8v3M9 12V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8M2 16h20v4H2z',
  Inspector:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
  Citizen:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q6 3 0 6m1 4q5 0 5 7',
  Finance:'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  reset:'M4 10a8.5 8.5 0 1 1 0 5M4 4v6h6',
  audit:'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v5l4 2',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  arrow:'M4 12h16m-6-6 6 6-6 6', close:'M6 6l12 12M18 6 6 18',
  check:'M4 12l5 5L20 6', conflict:'M12 3 2 20h20ZM12 9v4m0 3v.2',
  A:'M2 20h20M5 16l6-6m2-2 4-4M14 3l4 4 3-3M10 11l3 3-5 4H3v-4l4-5z',
  B:'M3 15h12V8H7v7M9 8V4h6l3 7h3v4h-3M10 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0M22 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  C:'M8 3 3 21m13-18 5 18M12 4v2m0 4v3m0 4v4',
  camera:'M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.1'
};
const icon = key=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const escapeHTML = s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const roles=['Planner','Vendor','Inspector','Citizen','Finance'];
const button=(action,label,style='',symbol='',extra='')=>`<button data-act="${action}" class="${style}" ${extra}>${symbol?icon(symbol):''}${label}</button>`;
const badge=(label,style='')=>`<span class="badge ${style}">${label}</span>`;
const stamp=()=>new Date().toISOString();
const local=t=>new Date(t).toLocaleString('en-GB',{hour12:false});
const title=(name,sub,actions='')=>`<div class="title flex between"><div><h2>${name}</h2><p>${sub}</p></div><div class="flex">${actions}</div></div>`;
const specs=[
  ['Utility trenching','trenching',['Trench measurements match the work plan','Utility inspection records reviewed']],
  ['Road resurfacing','resurfacing',['Surface level and finish inspected','Compaction test records reviewed']],
  ['Road markings','markings',['Line alignment checked on site','Marking width and spacing confirmed']]
];
const draft=()=>({images:[null,null],results:null,test:false,busy:false,msg:'',error:false});
let jobs, assignments, reports, events, role, current, review, citizenJob;
function reset() {
  jobs=specs.map(([name,short,checks],i)=>({
    name,short,checks,i,code:'ABC'[i],vendor:'Vendor '+'ABC'[i],site:'A1',start:8+i*3,end:11+i*3,
    needs:i?i-1:null,state:'Unscheduled',history:[],paid:false,draft:draft()
  }));
  assignments=[]; reports=[]; events=[]; current=0;review=0;citizenJob=0;role='Planner';
  log('Session opened','A1','Three planned packages await allocation.','Demo');
}
const slot=j=>String(j.start).padStart(2,'0')+':00 – '+j.end+':00';
const actor=()=>role==='Vendor'?jobs[current].vendor:role;
function log(stage,job,reason,who=actor()) {
  events.push({at:stamp(),actor:who,stage,scope:typeof job==='string'?job:job.site+' · '+job.vendor+' · '+job.name,reason});
}
function notice(message='',error=false) {
  $('#notice').className=error?'bad':'good';
  $('#notice').innerHTML=message?'<span>'+escapeHTML(message)+'</span>'+button('dismiss',icon('close'),'','','aria-label="Dismiss message"'):'';
}
function update(message='',error=false) {
  render();notice(message,error);
}
function refuse(stage,j,reason) {
  log(stage,j,reason); renderAudit();notice(reason,true);
}
// Half-open windows allow adjacent shifts. The PIN is never a lock key.
function allocate(batch) {
  const proposed=assignments.slice();
  for(const j of batch) {
    const overlap=proposed.find(a=>a.site===j.site && j.start<a.end && a.start<j.end);
    if(overlap) {
      refuse('Allocation refused',j,`${j.vendor} cannot book ${j.site} at ${slot(j)}. ${overlap.vendor} holds ${slot(overlap)}. Planner must choose another window or segment.`);
      return false;
    }
    proposed.push(j);
  }
  assignments=proposed;
  for(const j of batch) log('Allocated',j,'Exclusive window '+slot(j)+' on Main Road, East Lane.');
  return true;
}
function prerequisite(j) {
  const prev=jobs[j.needs];
  if(prev && prev.site===j.site && prev.state!=='Verified')
    return j.vendor+' cannot start on '+j.site+' until the inspector verifies '+prev.vendor+'’s '+prev.short+'.';
  return '';
}
function status(j) {
  return j.state==='Scheduled'?(prerequisite(j)?'Blocked':'Ready'):j.state;
}
const active=j=>['Active','Rework'].includes(j.state);
function requestStart(j) {
  if(role!=='Vendor'||j!==jobs[current]) return;
  const occupied=jobs.find(o=>o.site===j.site && active(o));
  const why=!assignments.includes(j)?'Planner must schedule the vendors first.':
    prerequisite(j) || (occupied?occupied.vendor+' already holds the active work area.':'') ||
    (j.state!=='Scheduled'?'This package is '+status(j)+'.':'');
  if(why) return refuse('Start refused',j,why);
  j.state='Active';log('Started',j,'Prerequisites met. Exclusive access granted.');
  update(j.vendor+' started on A1. Add the before and after images.');
}
const openReports=j=>reports.filter(r=>r.job===j&&!r.finding);
function finance(j) {
  if(j.paid) return 'Simulated settlement recorded';
  if(j.state!=='Verified') return 'Not eligible';
  return openReports(j).length?'On hold':'Eligible';
}
function settle(j) {
  if(role!=='Finance') return;
  const state=finance(j);
  if(state!=='Eligible') return refuse('Settlement refused',j,j.paid?'Already recorded. Duplicate settlement blocked.':
    state==='On hold'?'On hold until the inspector resolves '+openReports(j).map(r=>r.id).join(', ')+'.':'Inspector verification is required.');
  j.paid=true;log('Simulated settlement recorded',j,'Revision '+j.history.length+' verified with no open reports. No funds moved.');
  update('Simulated settlement recorded for '+j.vendor+'. No funds moved.');
}
function cards(publicView=false) {
  return '<div class="grid">'+jobs.map((j,i)=>{
    const state=status(j),prev=jobs[j.needs];
    let hint=prev?'Requires '+prev.vendor+' verification':'First in sequence';
    if(state==='Ready') hint='Ready to request a start';
    if(state==='Active') hint='Crew working on A1';
    if(state==='In review') hint='Awaiting inspector decision';
    if(state==='Verified') hint='Inspector signed off';
    if(state==='Rework') hint='Corrections required';
    const style=({Verified:'good',Ready:'good',Blocked:'warn',Active:'blue','In review':'blue',Rework:'bad'})[state]||'';
    return `<article class="card c${i}"><div class="flex between"><div class="icon">${icon(j.code)}</div>${badge(state,style)}</div>
      <h3>${j.vendor}</h3><div class="activity">${j.name}</div>
      <div class="clock">${icon('clock')}${slot(j)}</div>
      <div class="hint">${icon(state==='Verified'?'check':state==='Blocked'||(prev&&state==='Unscheduled')?'lock':'arrow')}${hint}</div>
      ${!publicView&&role==='Planner'&&assignments.length?button('crew','Open '+j.vendor,'text space','','data-id="'+i+'"'):''}</article>`;
  }).join('')+'</div>';
}
function plannerView() {
  const next=jobs.find(j=>j.state!=='Verified');
  const action=!assignments.length?button('schedule','Schedule all three vendors','primary','Planner'):
    jobs[0].state==='Scheduled'&&!events.some(e=>e.stage==='Start refused')?button('crew','Try Vendor B early','primary','Vendor','data-id="1"'):
    !next?button('Finance','View finance','primary','Finance'):
    next.state==='In review'?button('Inspector','Review evidence','primary','Inspector'):
    button('crew','Open '+next.vendor,'primary','Vendor','data-id="'+next.i+'"');
  return title('Work sequence','One active crew at a time on A1. All windows use the demo clock.',
    button('conflict','Try conflicting allocation','','conflict',assignments.length?'':'disabled')+action)+cards();
}
function tabs(action,value) {
  return '<div class="tabs flex">'+jobs.map(j=>button(action,j.vendor,'','',`aria-pressed="${j.i===value}" data-id="${j.i}"`)).join('')+'</div>';
}
function vendorView() {
  const j=jobs[current], d=j.draft, state=status(j), last=j.history.at(-1);
  let html=title('Vendor workspace','Choose the crew making the request.',tabs('crew',current));
  html+='<section class="panel">'+title(j.vendor+' · '+j.name,'A1, East Lane · Work and inspection window '+slot(j)+' (simulated)',badge(state,'blue'));
  if(['Unscheduled','Ready','Blocked'].includes(state)) {
    html+='<p>'+(prerequisite(j)|| (assignments.length?'No outstanding prerequisites.':'The planner must schedule all three packages.'))+'</p><div class="flex space">'+
      button('start','Request start','primary','arrow')+(!assignments.length?button('Planner','Go to planner'):state==='Blocked'?button('crew','Open '+jobs[j.needs].vendor,'','','data-id="'+j.needs+'"'):'')+'</div>';
  } else if(active(j)) {
    if(state==='Rework') html+='<div class="note warn">Inspector returned revision '+last.rev+' · '+escapeHTML(last.reason)+'</div>';
    html+='<h3>Evidence · Revision '+(j.history.length+1)+'</h3><p>Use JPG, PNG or WebP. Site and browser time are demo context only. Location is unverified.</p>';
    html+='<div class="flex space">'+button('pair',state==='Rework'?'Use corrected site pair':'Use illustrated site pair','','camera',d.busy?'disabled':'')+
      button('test','Model test only','','info',d.busy?'disabled':'')+'</div>';
    if(d.test) html+='<div class="note warn">Model test only · These calibration photos cannot be submitted. Use an illustrated site pair to return.</div>';
    if(d.illustrated) html+='<p class="small">Illustrated rehearsal · '+j.name+' on A1</p>';
    html+=photos(d,!d.test)+
      '<div class="flex">'+button('run',d.busy?'Analyzing…':d.error?'Retry analysis':'Run YOLOv8','primary','',d.busy||!d.images.every(Boolean)?'disabled':'')+
      button('submit','Submit evidence','','check',!d.results||d.busy||d.test?'disabled':'')+
      '<span id="aiState" role="status" class="'+(d.error?'bad':'muted')+'">'+escapeHTML(d.msg)+'</span></div>'+limits();
  } else {
    html+='<p>'+(state==='Verified'?'Inspector verified revision '+last.rev+'.':'Evidence submitted. An inspector must review revision '+last.rev+'.')+'</p>';
    if(state==='In review') html+=button('Inspector','Switch to Inspector','primary space','Inspector');
    else if(j.i<2) html+=button('crew','Open '+jobs[j.i+1].vendor,'primary space','arrow','data-id="'+(j.i+1)+'"');
  }
  return html+historyView(j)+'</section>';
}
const limits=()=>'<p class="small space">YOLOv8n · COCO · Local CPU. False detections are possible, especially on illustrations. Not detected does not mean absent. Object counts cannot certify depth, hidden work, compaction, materials, marking compliance or completion.</p>';
function photos(d,editable=false) {
  const pair=['BEFORE','AFTER'].map((side,i)=>{
    const boxes=d.results?.[i];
    const preview=d.images[i]?'<img alt="'+side+' preview" src="'+d.images[i]+'">':'Choose an image';
    return `<figure><strong>${side}</strong><div class="preview">${preview}</div>
      ${boxes?'<p class="small">'+(boxes.map(o=>o.label+' '+Math.round(o.score*100)+'%').join(' · ')||'No supported objects detected.')+'</p>':''}
      ${editable?'<input aria-label="'+side+'" type="file" data-side="'+i+'" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" '+(d.busy?'disabled':'')+'>':''}</figure>`;
  }).join('');
  return '<div class="pair">'+pair+'</div>'+(d.results?'<div class="note blue"><b>Detected counts · Before → After</b><br>'+Vision.summary(d.results)+'</div>':'');
}
function paintBoxes(d) {
  if(!d?.results) return;
  document.querySelectorAll('.preview img').forEach((img,i)=>{
    const canvas=document.createElement('canvas');
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',img.alt+' with object detections');
    img.decode().then(()=>{if(img.isConnected){Vision.draw(canvas,img,d.results[i]);img.replaceWith(canvas);}}).catch(()=>{});
  });
}
function historyView(j) {
  return j.history.map(r=>`<div class="row space"><div><b>Revision ${r.rev} · ${r.outcome}</b><p>${r.decision?('Inspector · '+local(r.decision)+' · '+escapeHTML(r.reason)):'Submitted '+local(r.at)}</p></div></div>`).join('');
}
function usePair(test) {
  if(test&&!window.localAssets) return notice('The model test photos are still loading. Check the download status above and retry.',true);
  const j=jobs[current];
  if(role!=='Vendor'||!active(j)||j.draft.busy) return;
  const d=j.draft=draft();
  d.test=test; d.illustrated=!test;
  d.images=test?['bus','sport'].map(key=>'data:image/jpeg;base64,'+localAssets[key]):
    [roadScene(j.i),roadScene(j.i+1,j.state==='Rework')];
  update();
}
async function selectImage(input) {
  const j=jobs[current], d=j.draft, side=Number(input.dataset.side), file=input.files[0];
  if(!file||role!=='Vendor'||!active(j)||d.test||d.busy) return;
  d.results=null;d.msg='';d.error=false;d.images[side]=null;d.illustrated=false;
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
    if(window.localAssets && [localAssets.bus,localAssets.sport].includes(data)) throw Error('Model test only. Choose a site image.');
    const header=atob(data.slice(0,24));
    const valid=type==='image/jpeg'?header.startsWith('\xff\xd8\xff'):type==='image/png'?header.startsWith('\x89PNG'):header.startsWith('RIFF')&&header.slice(8,12)==='WEBP';
    if(!valid) throw Error('Unreadable image. Choose a valid JPG, PNG or WebP.');
    const img=new Image();img.src=src;
    await img.decode().catch(()=>{throw Error('Unreadable image. Choose a different photo.');});
    d.images[side]=src;
  } catch(e) {error=e.message;}
  d.busy=false;
  if(role==='Vendor'&&jobs[current]===j) update(error,!!error);
}
async function runAI() {
  const j=jobs[current],d=j.draft;
  if(role!=='Vendor'||!active(j)||d.busy||!d.images.every(Boolean)) return;
  d.busy=true;d.error=false;d.results=null;notice();
  const visible=()=>role==='Vendor'&&jobs[current]===j;
  const progress=async msg=>{
    d.msg=msg;
    if(visible()) render();
    await new Promise(resolve=>setTimeout(resolve,45));
  };
  try {
    await progress('Loading YOLOv8n locally…');
    await Vision.load();
    const pair=[];
    for (const [i,side] of ['BEFORE','AFTER'].entries()) {
      await progress('Analyzing '+side+' · '+(i+1)+' of 2');
      pair.push(await Vision.detect(d.images[i]));
    }
    d.results=pair;
    d.msg=d.test?'Model test complete · Submission disabled':'Analysis complete · Inspector review required';
  } catch(error) {
    console.error(error);
    d.error=true;
    d.msg='Analysis failed. Retry or reopen the complete offline file in a current Chrome or Edge browser with WebAssembly enabled.';
  } finally {
    d.busy=false;
    if(visible()) render();
  }
}
function submit() {
  const j=jobs[current],d=j.draft;
  if(role!=='Vendor'||!active(j)||!d.results||d.test||d.busy) return;
  const r={at:stamp(),rev:j.history.length+1,vendor:j.vendor,segment:j.site,activity:j.name,
    images:d.images,results:d.results,outcome:'In review',illustrated:d.images.some(src=>src.startsWith('data:image/svg'))};
  j.history.push(r);j.state='In review';review=j.i;j.draft=draft();
  log('Evidence submitted',j,'Revision '+r.rev+(r.illustrated?' · Includes illustration':' · Local images')+' · '+Vision.summary(r.results));
  update('Revision '+r.rev+' submitted. Switch to Inspector for independent review.');
}
function inspectorView() {
  const j=jobs[review],r=j.history.at(-1);
  let html=title('Inspector review','Verify the records and physical work independently.',tabs('review',review));
  html+=reports.filter(r=>!r.finding).map(r=>`<section class="panel"><h3>Investigate ${r.id} · ${r.job.vendor} · ${r.job.name}</h3>
    <p>${escapeHTML(r.reason)}</p><label>Investigation finding<textarea id="finding${r.n}" required maxlength="600"></textarea></label>
    ${button('resolve','Resolve report','primary','','data-id="'+r.n+'"')}</section>`).join('');
  html+='<section class="panel">'+title(j.vendor+' · '+j.name,'A1, East Lane · Inspection window '+slot(j)+' (simulated)',badge(status(j)));
  if(!r) return html+'<p>No submission yet. The vendor must start and submit a pair of images.</p></section>';
  html+='<b>Revision '+r.rev+' · Submitted '+local(r.at)+'</b><p>'+(r.illustrated?'Includes rehearsal illustrations':'Local photos')+' · Location unverified</p>'+photos(r)+limits();
  if(j.state==='In review') {
    html+='<h3 class="space">Inspector checklist</h3><p>Confirm both checks before verification.</p>'+
      j.checks.map((check,i)=>'<label><input type="checkbox" id="check'+i+'">'+check+'</label>').join('')+
      '<label>Reason for rework<textarea maxlength="600" id="reason" placeholder="Required when returning work"></textarea></label><div class="flex">'+
      button('return','Return for rework','danger')+button('verify','Verify milestone','primary','check')+'</div>';
  } else if(j.state==='Verified') {
    html+=j.i<2?button('crew','Open '+jobs[j.i+1].vendor,'primary space','arrow','data-id="'+(j.i+1)+'"'):button('Citizen','Go to citizen view','primary space');
  } else html+=button('crew','Back to '+j.vendor,'primary space','','data-id="'+review+'"');
  return html+historyView(j)+'</section>';
}
function decide(verify) {
  const j=jobs[review],r=j.history.at(-1);
  if(role!=='Inspector'||j.state!=='In review'||!r) return;
  const reason=$('#reason').value.trim();
  if(!verify&&!reason) return refuse('Return refused',j,'Enter the reason for rework.');
  if(verify&&!j.checks.every((_,i)=>$('#check'+i).checked)) return refuse('Verification refused',j,'Confirm both inspector checks for revision '+r.rev+'.');
  r.reason=verify?j.checks.join(' · '):reason;
  r.outcome=verify?'Verified':'Returned for rework';r.decision=stamp();r.by=actor();
  j.state=verify?'Verified':'Rework';
  log(r.outcome,j,'Revision '+r.rev+' · '+r.reason);
  const next=jobs[review+1];
  update(verify?j.vendor+' verified. '+(next?next.vendor+' is ready to request a start.':'All three milestones verified.'):'Returned to '+j.vendor+' for rework. Later packages remain blocked.');
}
function citizenView() {
  const choices=jobs.filter(j=>j.state==='Verified'&&!j.paid);
  if(!choices.includes(jobs[citizenJob])) citizenJob=choices[0]?.i;
  let html=title('Community progress','Main Road · A1, East Lane','<a href="#citizen">Site QR destination (simulation)</a>')+cards(true);
  html+='<section class="panel"><h2>Report a discrepancy</h2>';
  if(choices.length) html+='<label>Verified milestone &nbsp;<select id="target">'+choices.map(j=>'<option value="'+j.i+'" '+(j.i===citizenJob?'selected':'')+'>'+j.name+'</option>').join('')+'</select></label>'+
    '<label>What did you observe on A1?<textarea maxlength="600" id="report" placeholder="Describe the location and issue" required></textarea></label>'+button('report','File report','primary');
  else html+='<p>No verified milestone is currently open for reporting.</p>';
  return html+reports.map(r=>`<div class="row space"><div><b>${r.id} · ${r.job.name}</b><p>${escapeHTML(r.reason)}</p></div>${badge(r.finding?'Resolved':'Open',r.finding?'good':'warn')}</div>`).join('')+'</section>';
}
function fileReport() {
  if(role!=='Citizen') return;
  const j=jobs[Number($('#target').value)],reason=$('#report').value.trim();
  if(!reason) return notice('Describe the issue before filing.',true);
  if(!j||j.state!=='Verified'||j.paid) return notice('Choose a milestone open for reports.',true);
  const n=reports.length,id='A1-'+(101+n);
  reports.push({id,n,job:j,reason,finding:''});
  log('Discrepancy opened',j,id+' · '+reason);
  update('Report '+id+' is open for inspector investigation.');
}
function resolveReport(n) {
  const r=reports[n];
  if(role!=='Inspector'||!r||r.finding) return;
  const text=$('#finding'+n).value.trim();
  if(!text) return refuse('Resolution refused',r.job,'Record an investigation finding for '+r.id+'.');
  r.finding=text;
  const result=openReports(r.job).length?'Other reports remain open.':'Hold cleared. Finance must record settlement separately.';
  log('Report resolved',r.job,r.id+' · '+text+' · '+result);
  update(r.id+' resolved. '+result);
}
function financeView() {
  return title('Settlement eligibility','Simulation only. No payments are sent.')+'<div class="grid">'+jobs.map(j=>{
    const state=finance(j);
    return `<article class="card"><h3>${j.vendor}</h3><p>A1 · ${j.name}</p><div class="space">${badge(state,j.paid?'blue':state==='Eligible'?'good':state==='On hold'?'warn':'')}</div>
      <p>${j.paid?'No funds moved.':state==='On hold'?'Inspector investigation required · '+openReports(j).map(r=>r.id).join(', '):state==='Eligible'?'Verified with no open reports.':'Awaiting verification.'}</p>
      ${button('settle',j.paid?'Test duplicate prevention':'Record simulated settlement',state==='Eligible'?'primary space':'space','','data-id="'+j.i+'"')}</article>`;
  }).join('')+'</div>';
}
function renderAudit() {
  const el=$('#audit');el.hidden=role==='Citizen';
  if(el.hidden){el.innerHTML='';return;}
  el.innerHTML='<div class="flex between"><h2 class="flex">'+icon('audit')+'Decision timeline</h2>'+button('export','Export CSV','','download')+'</div><div class="log">'+
    events.slice().reverse().map(e=>`<div class="row">${icon(e.stage.includes('refused')?'conflict':e.stage==='Session opened'?'info':'check')}<div><b>${e.stage}</b> · ${e.actor} · ${e.scope}<p>${escapeHTML(e.reason)}</p></div><time datetime="${e.at}">${local(e.at)}</time></div>`).join('')+'</div>';
}
function exportAudit() {
  const rows=[['UTC timestamp','Actor','Decision','Segment and package','Reason'],...events.map(e=>[e.at,e.actor,e.stage,e.scope,e.reason])];
  const quote=value=>'"'+value.replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
  const csv=rows.map(row=>row.map(quote).join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  link.download='InfraPulse-A1-audit.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
function render() {
  const count=jobs.filter(j=>j.state==='Verified').length;
  $('#reset').style.display=role==='Citizen'?'none':'flex';
  $('#count').textContent=count+' of 3 milestones verified';
  $('#meter').innerHTML=jobs.map(j=>'<span class="'+(j.state==='Verified'?'done':'')+'"></span>').join('');
  $('nav').innerHTML=roles.map(r=>button(r,r,'',r,'aria-pressed="'+(r===role)+'"')).join('');
  $('#view').innerHTML=({Planner:plannerView,Vendor:vendorView,Inspector:inspectorView,Citizen:citizenView,Finance:financeView})[role]();
  if(role==='Inspector') paintBoxes(jobs[review].history.at(-1));
  if(role==='Vendor') paintBoxes(jobs[current].draft);
  renderAudit();
}
function changeRole(next) {
  role=next;
  if(role==='Inspector') {
    const pending=jobs.find(j=>j.state==='In review');
    if(pending) review=pending.i;
  }
  if(role!=='Citizen'&&location.hash==='#citizen') history.replaceState(null,'',location.href.split('#')[0]);
  update();
  if($('nav').getBoundingClientRect().top<0) $('nav').scrollIntoView();
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-act]');
  if(!el) return;
  const action=el.dataset.act,i=Number(el.dataset.id);
  if(roles.includes(action)) {changeRole(action);return;}
  switch(action) {
    case 'schedule':
      if(role==='Planner'&&!assignments.length&&allocate(jobs)){
        jobs.forEach(j=>j.state='Scheduled');current=1;
        update('All three vendors scheduled. Open Vendor B to test an early start.');
      } break;
    case 'conflict':
      if(role==='Planner'&&assignments.length) allocate([{...jobs[1],start:9,end:10}]);break;
    case 'crew': current=i;changeRole('Vendor');break;
    case 'review': review=i;update();break;
    case 'start':requestStart(jobs[current]);break;
    case 'pair':usePair(false);break;
    case 'test':usePair(true);break;
    case 'run':runAI();break;
    case 'submit':submit();break;
    case 'return':case 'verify':decide(action==='verify');break;
    case 'report':fileReport();break;
    case 'resolve':resolveReport(i);break;
    case 'settle':settle(jobs[i]);break;
    case 'dismiss':notice();break;
    case 'export':exportAudit();break;
    case 'reset':$('dialog').showModal();break;
    case 'cancel':$('dialog').close();break;
    case 'clear':$('dialog').close();reset();changeRole('Planner');window.scrollTo(0,0);break;
  }
});
document.addEventListener('change',e=>{
  if(e.target.hasAttribute('data-side')) selectImage(e.target);
  if(e.target.id==='target') citizenJob=Number(e.target.value);
});
window.addEventListener('hashchange',()=>{if(location.hash==='#citizen') changeRole('Citizen');});
$('#road').src=roadScene();
$('#location').innerHTML=icon('pin')+' Main Road <b>·</b> A1, East Lane <b>·</b> PIN 400001';
$('#reset').insertAdjacentHTML('afterbegin',icon('reset'));
reset();
changeRole(location.hash==='#citizen'?'Citizen':'Planner');
