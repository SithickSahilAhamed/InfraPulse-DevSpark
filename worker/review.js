// This module runs on both sides. Only the Worker issues a persisted decision.
// Browser observations are advisory. They never authenticate a photo.
export function observations(input,n){
 const src=input||{},pairs=[];
 for(const v of Array.isArray(src.pairs)?src.pairs.slice(0,3):[]){
  if(!Number.isInteger(v?.i)||!Number.isInteger(v.j)||v.i<0||v.i>=v.j||v.j>=n||
   !Number.isInteger(v.count)||v.count<12||v.count>500||
   !Number.isFinite(v.corr)||Math.abs(v.corr)>1||!Number.isFinite(v.change)||v.change<0||v.change>1)continue;
  pairs.push({i:v.i,j:v.j,count:v.count,corr:v.corr,change:v.change,mirrored:v.mirrored===true});
 }
 const map=fn=>Array.from({length:n},(_,i)=>fn(i));
 const prints=map(i=>{
  const v=src.prints?.[i];
  return typeof v==='string'&&v.length<=1024&&/^[A-Za-z0-9+/]*={0,2}$/.test(v)&&v.length%4===0?v:'';
 });
 return {pairs,prints,gps:(Array.isArray(src.gps)?src.gps:[]).filter(g=>Number.isInteger(g?.i)&&g.i>=0&&g.i<n&&typeof g.inside==='boolean').slice(0,n).map(({i,inside})=>({i,inside})),cv:src.cv===true,scores:map(i=>{
  const v=src.scores?.[i];return Number.isFinite(v)&&v>=0&&v<=1?v:null;
 }),declared:map(i=>src.declared?.[i]===true)};
}

// Compare compact ORB descriptors without disclosing other crews' images.
export function previousFeatures(current,older){
 const unpack=value=>{
  const s=atob(value),vectors=[];
  for(let i=0;i+16<=s.length;i+=16)vectors.push(s.slice(i,i+16));
  return vectors;
 };
 const prior=older.filter(Boolean).map(unpack);
 for(const code of current.filter(Boolean)){
  const points=unpack(code);
  for(const old of prior){
   const used=new Set();
   for(const p of points){
    for(let k=0;k<old.length;k++){
     if(used.has(k))continue;
     let bits=0;
     for(let i=0;i<16&&bits<=18;i++){
      let v=p.charCodeAt(i)^old[k].charCodeAt(i);
      while(v){bits++;v&=v-1}
     }
     if(bits<=18){used.add(k);break}
    }
    if(used.size>=9)return true;
   }
  }
 }
 return false;
}
// COCO supplies context. A separate optional construction scan supplies tools.
// Never translate a missing detection into proof of defective work.
export function stageFindings(record,job={}){
 const name=job.name||record.activity||'';
 const [tools,check]=/trench|excavat|pipe|drain|digging/i.test(name)?
  [['excavator','shovel','pickaxe','jackhammer'],'check the trench depth record, backfill and reinstatement']:
  /resurfac|asphalt|paving|pavement|tarring/i.test(name)?
  [['road roller','concrete mixer'],'check compaction records and surface continuity']:
  /marking|striping|lane paint/i.test(name)?
  [[], 'measure line width and inspect alignment and continuity']:
  [[], 'check the finished work against the signed specification'];
 const n=record.images.length;
 const stages=n===3?['Before','During','After']:n===2?['Before','After']:['Photo'];
 return stages.map((stage,i)=>{
  const found=[...(record.results?.[i]||[]),...(record.tools?.[i]||[])].filter(o=>o.score>=.4);
  const labels=[...new Set(found.map(o=>o.label))];
  const hits=tools.filter(t=>labels.includes(t));
  const plant=labels.filter(t=>['excavator','road roller','concrete mixer','jackhammer'].includes(t));
  const street=labels.filter(t=>['person','truck','bus','car','motorcycle','bicycle'].includes(t));
  const context=street.length?'Detected '+street.join(', ')+'. ':'';
  const activity=plant.length?'Possible '+plant.join(', ')+'. ':'';
  let note;
  if(stage==='Before')note=activity+(plant.length?'Check capture time. Work may already be underway.':'Confirm the undisturbed baseline and matching landmarks.');
  else if(stage==='During'){
   note=hits.length?'Possible '+hits.join(', ')+' consistent with '+name+'. ':activity+
    (tools.length?'Look for '+tools.join(' or ')+'. '+(record.tools?.[i]?'No strong match. ':'Run the tool scan or check manually. '):'Confirm the task and work area against the order. ');
   if(labels.includes('person'))note+='Review crew protection and barriers. ';
   if(plant.some(t=>!tools.includes(t))&&tools.length)note+='Check whether the equipment belongs to another activity.';
  }else note=activity+(plant.length?'Confirm machinery has cleared the finished area. ':'')+'Inspector to '+check+'.';
  return {stage,note:(context+note).trim()};
 });
}
export function workReview(record,job={},exact=false){
 const n=record.images.length,last=n-1,stages=n===3?['Before','During','After']:n===2?['Before','After']:['Photo'];
 const data=observations(record.analysis,n),sample=record.illustrated||record.sample;
 const rows=[],add=(label,status,reason)=>rows.push({label,status,reason});
 const view=data.pairs.find(p=>p.i===0&&p.j===last);
 const repeat=data.pairs.find(p=>p.corr>=.965&&p.change<.07&&p.count>=18);
 const reuse=record.screen?.reuse?.length||record.screen?.similar?.length||record.prior;
 const weak=record.quality.some(q=>q.blank||q.mean<40||q.mean>222||q.focus<20||q.contrast<14);
 const labels=new Set([...(record.results||[]).flat(),...(record.tools||[]).flat()].filter(o=>o.score>=.4).map(o=>o.label));
 const relevant=/trench|excavat|pipe|drain/i.test(job.name)?['excavator','shovel','pickaxe','jackhammer']:
 /resurfac|asphalt|paving/i.test(job.name)?['road roller','concrete mixer']:[];
 const tools=relevant.filter(t=>labels.has(t));
 const spots=record.quality[last].regions?.length||0;
 const known=data.declared.some(Boolean);
 const flagged=stages.filter((_,i)=>data.scores[i]>=.9);
 const origin=sample?'Practice material · excluded from origin verification.':known?'File metadata indicates synthetic content. Verify the original source.':
 flagged.length?'Possible AI-generated content · '+flagged.join(', ')+'. Check original camera files and capture receipts.':
 data.scores.includes(null)?'Origin model unavailable. Check the original file manually.':'No strong AI-generation signal. Authenticity remains unverified.';
 if(n>1){
  add('Meaningful change',exact?'Fail':'Unverified',exact?'Identical evidence cannot demonstrate change.':!view?'No reliable alignment. Compare matching views.':
   view.count+' aligned features · '+Math.round(view.change*100)+'% of overlapping pixels changed after light adjustment. '+(repeat?'Check for a repeated view.':'Confirm actual improvement on site.'));
 }
 add('Work relevance','Unverified',tools.length?'Possible '+tools.join(', ')+'. Confirm completed work against the specification.':
  'Check '+(job.name||'the work order')+' against the scene. Objects alone cannot confirm completion.');
 add('Visible defects','Unverified',spots?spots+' contrast regions to inspect for damage, gaps or shadows. Check the highlighted areas.':'No conclusive defect assessment. Inspect the finish and barriers.');
 add('Duplicate images',exact?'Fail':sample||repeat||reuse||weak||!data.cv||data.prints.some(s=>s.length<300)?'Unverified':'Pass',
  exact?'Identical file. Replace it before submission.':repeat?stages[repeat.i]+' and '+stages[repeat.j]+' closely match after alignment'+(repeat.mirrored?' and reflection':'')+'. Check for an edited copy.':
  reuse?'Similar evidence found. Check the originals and earlier submissions.':sample?'Practice images excluded.':
  !data.cv||data.prints.some(s=>s.length<300)||weak?'Not enough detail for a reliable match.':'No close match in the images checked. Coverage is limited to available evidence.');
 const gps=record.stamps||[],bad=gps.some(s=>s?.geo?.ok===false);
 const located=!data.gps.some(g=>!g.inside)&&!sample&&gps.length===n&&gps.every(s=>s?.geo?.ok&&s.geo.source==='camera'&&!s.geo.offline&&!s.pending&&(s.signature||record.fingerprints?.length));
 add('Location',bad?'Fail':located?'Pass':'Unverified',bad?'GPS uncertainty crosses the zone. Recheck location.':data.gps.some(g=>!g.inside)?'File coordinates disagree with the zone. Check the original.':located?'Camera receipts place each stage inside the zone. Confirm landmarks separately.':'No complete set of online, in-zone camera receipts. Check the site log.');
 const reject=rows.some(r=>r.status==='Fail')||record.screen?.pass===false;
 const notes=[...rows.filter(r=>r.status!=='Pass').map(r=>r.label)];
 return {stages:stageFindings(record,job),rows,origin,flagged:!!(known||flagged.length),decision:reject?'Rejected':notes.length||sample||weak||known||flagged.length||data.scores.includes(null)?'Manual Review':'Approved',
 reason:reject?(record.screen?.pass===false?'Photo usability below threshold.':rows.find(r=>r.status==='Fail').reason):'Inspector confirmation required · '+notes.join(', ')+'.'};
}
