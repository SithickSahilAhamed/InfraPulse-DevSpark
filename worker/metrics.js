// The client supplies pixel statistics and model detections. The server applies
// the same published scoring rules. No score estimates engineering compliance.
export function screenEvidence(quality,groups,illustrated=false){
 const stages=['Before','During','After'],findings=[],warnings=[],regions=[],similar=[];
 const scores=quality.map((q,i)=>{
  let s=100;
  const risk=(message,penalty)=>{s-=penalty;findings.push(stages[i]+' · '+message);};
  if(q.mean<40||q.mean>222)risk(q.mean<40?'Very dark. Improve lighting.':'Overexposed. Reduce glare.',35);
  if(q.contrast<14)risk('Weak contrast. Use a clearer view.',20);
  if(q.focus<20)risk('Possible blur. Steady the camera and refocus.',35);
  if(q.width<320||q.height<240)risk('Low resolution. Move closer to the work.',20);
  const objects=groups[i];
  if(objects.some(o=>o.label==='person')&&objects.some(o=>['car','truck','bus','motorcycle'].includes(o.label)))
   warnings.push(stages[i]+' · People and vehicles detected. Check crew separation and barriers.');
  return Math.max(0,s);
 });
 for(const [a,b] of [[0,1],[1,2],[0,2]]){
  const first=quality[a],last=quality[b],diff=first.grid.map((v,i)=>last.grid[i]-v);
  const mean=diff.reduce((s,d)=>s+Math.abs(d),0)/64;
  const bits=[...first.signature].filter((v,i)=>v!==last.signature[i]).length;
  const pair=stages[a]+' → '+stages[b];
  const cells=diff.map((d,i)=>({d,i})).filter(o=>o.d < -55).sort((x,y)=>x.d-y.d).slice(0,6).map(o=>o.i);
  regions.push({pair,change:Math.round(mean*100/255),cells});
  if(!illustrated&&bits<=3&&mean<6)similar.push(pair);
  if(cells.length&&b===2)warnings.push(pair+' · New dark patches. Check for shadows, open gaps or surface damage.');
 }
 if(similar.length)warnings.push('Very similar stages · '+similar.join(', ')+'. Confirm that each photo shows a distinct stage.');
 const score=Math.round(scores.reduce((s,n)=>s+n,0)/3);
 const pass=score>=85&&Math.min(...scores)>=60;
 return {score,scores,pass,findings,warnings,regions,similar,
  recommendation:!pass?'Return for clearer evidence.':warnings.length?'Review flagged areas and site safety before sign-off.':'Proceed to measurement and on-site checks.'};
}

// Delivery indicators are calculated only from the work recorded in this project.
export function deliveryModel(project,day){
 const DAY=86400000;
 const add=(d,n)=>new Date(Math.min(Date.parse("9999-12-31"),Date.parse(d)+n*DAY)).toISOString().slice(0,10);
 const delta=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
 const date=iso=>new Date(Date.parse(iso)+19800000).toISOString().slice(0,10);
 const rows=[];
 const live=project.zones.some(z=>z.jobs.some(j=>j.state!=='Unscheduled'));
 for(const z of project.zones){
  const order=z.jobs.filter(j=>j.startDate&&j.endDate&&(!live||j.state!=='Unscheduled')).slice().sort((a,b)=>(a.startDate+a.start).localeCompare(b.startDate+b.start)||a.i-b.i);
  const indexed=new Map();
  let available='';
  for(const j of order){
   const last=j.updates?.at(-1),closed=j.state==='Verified',declined=j.response?.status==='Declined';
   const pending=j.extensions?.find(r=>r.status==='Pending');
   const blocked=z.reports.some(r=>r.i===j.i&&!r.closed&&(!r.public||r.hold||r.repair));
   const started=['Active','Rework','In review'].includes(j.state);
   const reasons=[],duration=delta(j.startDate,j.endDate)+1;
   let start=j.startDate,finish=j.endDate;
   const later=(d,why)=>{if(d>finish){finish=d;reasons.push(why);}};
   if(!closed){
    if(!started){
     if(!project.rehearsal&&live&&day>start){start=day;reasons.push('Start date passed');}
     for(const n of j.needs){
      const dep=indexed.get(n);
      if(dep&&dep.finish>dep.planned&&dep.finish>=start){
       start=add(dep.finish,1);reasons.push('Waiting for '+dep.name);
      }
     }
     if(available&&available>=start){start=add(available,1);reasons.push('Zone occupied');}
     finish=add(start,duration-1);
    }
    if(declined)reasons.push('Vendor declined');
    if(j.state==='Scheduled'&&!j.response)reasons.push('Acceptance pending');
    if(j.state==='Rework')reasons.push('Rework');
    if(last?.delay&&!last.addressed)reasons.push('Delay flagged');
    if(pending){reasons.push('Extension pending');later(pending.target,'Requested finish');}
    if(started&&!project.rehearsal)later(day,'Past due');
    if(started&&j.startedAt&&last?.percent>0&&last.percent<100&&j.state==='Active'){
     const first=date(j.startedAt),sample=last.day||date(last.at);
     const elapsed=delta(first,sample)+1;
     if(elapsed>=1&&elapsed<=3650&&first>=j.startDate){
      const remaining=Math.ceil(elapsed*(100-last.percent)/last.percent);
      later(add(!project.rehearsal&&sample<day?day:sample,remaining),'Pace at '+last.percent+'%');
     }
    }
   }else if(!project.rehearsal&&j.history.at(-1)?.decision){
    finish=date(j.history.at(-1).decision);
    if(finish>j.endDate)reasons.push('Signed off late');
   }
   if(blocked)reasons.push('Complaint hold');
   const slip=Math.max(0,delta(j.endDate,finish));
   const level=declined||blocked||j.state==='Rework'||slip>=3?'High':reasons.length||slip?'Watch':'On track';
   const row={uid:j.uid,zone:z.code,name:j.name,vendor:j.vendor,vendorId:j.vendorId,state:j.state,planned:j.endDate,start,finish,slip,reasons:[...new Set(reasons)],level,closed,blocked};
   if(finish>j.endDate&&finish>available)available=finish;
   rows.push(row);indexed.set(j.i,row);
  }
 }
 const vendors=project.vendors.map(v=>{
  const all=project.zones.flatMap(z=>z.jobs.filter(j=>j.vendorId===v.id&&(!live||j.state!=='Unscheduled')));
  const delivered=all.filter(j=>j.state==='Verified');
  const failed=all.filter(j=>j.history.some(r=>r.outcome==='Returned for rework')).length;
  const late=delivered.filter(j=>j.history.at(-1)?.late||(!project.rehearsal&&j.endDate&&j.history.at(-1)?.decision&&date(j.history.at(-1).decision)>j.endDate)).length;
  const defects=project.zones.reduce((t,z)=>t+z.reports.filter(r=>r.repair&&z.jobs[r.i]?.vendorId===v.id).length,0);
  const refusals=all.filter(j=>j.response?.status==='Declined').length;
  const rated=all.filter(j=>j.history.some(r=>r.decision)).length;
  const score=rated?Math.max(0,Math.round(100-40*failed/rated-30*late/Math.max(1,delivered.length)-30*Math.min(1,defects/rated))):null;
  const risk=rows.some(r=>r.vendorId===v.id&&r.level==='High')||score!==null&&score<65?'High':rows.some(r=>r.vendorId===v.id&&r.level==='Watch')||score!==null&&score<85?'Watch':rated?'On track':'Unrated';
  return {id:v.id,name:v.name,total:all.length,done:delivered.length,rated,failed,defects,late,refusals,score,risk};
 });
 return {rows,vendors,live};
}

export function briefData(p){
 const all=p.zones.flatMap(z=>z.jobs).filter(j=>j.state!=='Unscheduled');
 const m=deliveryModel(p,p.clock.slice(0,10));
 return {name:p.name,pin:p.pin,department:p.board?.department||'Unassigned',zones:p.zones.map(z=>{
  const work=m.live?m.rows.filter(x=>x.zone===z.code):[],reports=z.reports.filter(r=>!r.closed);
  const high=work.filter(x=>x.level==='High').length,watch=work.filter(x=>x.level==='Watch').length;
  const disputed=z.jobs.some(j=>j.transfers?.some(t=>t.dispute&&!t.retired))||z.handover?.some(t=>t.state==='Disputed')||false;
  const risk=high||disputed||reports.some(r=>r.category==='Safety')?'High':watch||reports.length?'Watch':work.length?'On track':'Idle';
  return {lat:z.lat,lon:z.lon,name:z.name,radius:z.radius,code:z.code,risk,high,watch,disputed,reports:reports.length};
 }),total:all.length,done:all.filter(j=>j.state==='Verified').length,risk:m.live?m.rows.filter(r=>r.level==='High').length:0,open:p.zones.reduce((n,z)=>n+z.reports.filter(r=>!r.closed).length,0),budget:p.board?.budget,finish:m.live?m.rows.map(r=>r.finish).sort().at(-1):null,spend:p.escrow?.spent||0,slots:all.map(j=>({name:j.vendor,zone:j.site,from:j.startDate+j.start,to:j.endDate+j.end}))};
}
