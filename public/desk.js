'use strict';
const deskState={tab:'work',filter:'',vendor:'',zone:''};
const cash=n=>n==null?'Unset':'₹'+Number(n).toLocaleString('en-IN');
const allWork=()=>project.zones.flatMap(z=>z.jobs);
const coloured=s=>badge(esc(s),['On track','Recorded','Eligible','Verified'].includes(s)?'good':['High','Finance hold','Report hold','Rework'].includes(s)?'bad':['Watch','Amount needed','In review','Inspection hold'].includes(s)?'warn':'');
const ledgerButton=(j,action,name,primary=false)=>`<button type="button" class="${primary?'primary':''}" data-ledger="${action}" data-uid="${esc(j.uid)}">${name}</button>`;
const workJump=(uid,label='Open work')=>`<button type="button" class="text" data-jump="${esc(uid)}">${esc(label)}</button>`;
const formatDay=d=>d?prettyDate(d):'—';
const deskTiles=items=>'<div class="deskStats">'+items.map(([name,value])=>`<div><small>${esc(name)}</small><b>${esc(value)}</b></div>`).join('')+'</div>';
const tableBox=(headers,rows)=>rows.length?`<div class="scrollDesk"><table class="deskTable"><thead><tr>${headers.map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p class="emptyDesk">No matching activities. Check the filters or add work to the project.</p>';
const deskHeading=(label,copy,exportable=true)=>title(label,copy,exportable?'<button id="deskExport">Export CSV</button>':'');
const groupSum=list=>list.reduce((s,j)=>s+(j.receipt?.amount??j.amount??0),0);
const blockedGate=j=>j.gate?.toLowerCase().includes('hold');
const paymentState=j=>j.releaseStatus||j.gate;
function moneyButtons(j){
 const controls=[ledgerButton(j,'details',j.paid?'Receipt':'Details')];
 if(j.canTestTransfer&&!j.receipt.sandbox)controls.push(ledgerButton(j,'sandbox','Send Stripe test transfer'));
 if(j.receipt?.sandbox)controls.push('<span>Stripe test · '+esc(j.receipt.sandbox.id)+'</span>');
 if(!j.paid&&role==='Planner')controls.unshift(ledgerButton(j,'award',j.amount?'Edit amount':'Set amount',!j.amount));
 if(!j.paid&&role==='Finance'){
  if(j.gate==='Eligible'){
   const ready=j.bill?.rev===j.history.length;
   if(!project.controlled||j.approval?.phase==='Finance billing')controls.unshift(ledgerButton(j,'bill',ready?'Revise invoice':'Prepare invoice',!ready));
   if(ready&&paymentState(j)==='Eligible')controls.unshift(ledgerButton(j,'settle','Settle',true));
  }
  controls.push(ledgerButton(j,j.stop?'release':'freeze',j.stop?'Lift hold':'Place hold'));
 }
 if(role==='Finance'&&j.receipt?.retention&&!j.receipt.released)controls.push(ledgerButton(j,'retention','Release retention'));
 return '<div class="flex">'+controls.join('')+'</div>';
}
function moneyForm(j,op){
 if(['fund','bill','retention'].includes(op))return accountingSheet(j,op);
 const r=j.history.at(-1),gate=esc(j.gate||'Pending');
 const header=`<div class="summaryMoney"><small>${esc(j.site+' · '+j.vendor)}</small><h3>${esc(j.name)}</h3><strong>${cash(j.receipt?.amount??j.amount)}</strong> · ${gate}<p>${slot(j)}</p></div>${invoiceSummary(j)}`;
 if(op==='details'){
  const receipt=j.receipt;
  const extra=receipt?`<p><b>${esc(receipt.ref)}</b> · ${istDate(receipt.at)} · Revision ${receipt.rev}</p>`:j.paid?'<p>Earlier simulated record · '+istDate(j.paid)+'</p>':'';
  const timeline=[...(j.terms||[]).map(t=>({at:t.at,text:cash(t.prior)+' → '+cash(t.amount)+' · '+t.reason})),...(j.holds||[]).map(t=>({at:t.at,text:(t.op==='freeze'?'Held':'Released')+' · '+t.note}))].sort((a,b)=>b.at.localeCompare(a.at));
  const initial=r?.screen?`<p>Evidence ${r.screen.score}/100 · ${esc(r.outcome)} · ${r.safety?'Safety review signed':'Safety review pending'}</p>`:r?'<p>Earlier inspection · Evidence score unavailable</p>':'';
  openSheet(j.paid?'Simulated settlement receipt':'Milestone details',header+`<p>${esc(project.name)} · PIN ${project.pin}</p>${extra}${initial}
   <p>${esc(j.spec)} · ${measurement(j)}</p><p>${j.stop?'Hold reason · '+esc(j.stop.note):''}</p>
   ${timeline.map(item=>`<p class="moveLine">${istDate(item.at)} · ${esc(item.text)}</p>`).join('')}
   <p>Simulation only. No funds are transferred.</p>${button('print','Print / Save PDF','primary')}`);
  return;
 }
 const award=op==='award',settle=op==='settle';
 const form=award?`<label>Milestone value (₹)<input id="awardValue" type="number" min="1" max="100000000000" required step="1" value="${j.amount??''}"></label>`:'';
 const label=award?'Save amount':settle?'Record simulated settlement':op==='freeze'?'Place hold':'Lift hold';
 openSheet(label,`<form id="moneyForm">${header}${form}
 ${settle?'<p>This records the verified milestone once and locks its value. No funds move.</p>':!award||j.amount?'<label>Reason<textarea id="ledgerReason" required maxlength="240"></textarea></label>':'<p>The assigned vendor and Finance will see this amount.</p>'}
 <p id="planError" role="alert"></p><button class="primary">${label}</button></form>`);
 $('#moneyForm').onsubmit=e=>{
  e.preventDefault();
  const reason=$('#ledgerReason')?.value.trim();
  if($('#ledgerReason')&&!reason){$('#planError').textContent='Enter a reason.';return;}
  sendTeam(op,{i:j.i,zone:j.site,bill:j.bill?.id,amount:award?$('#awardValue').valueAsNumber:j.amount,reason});
 };
}
function authorizationSummary(j){
 const a=j.authorization;
 if(!a||j.gate!=='Eligible')return '';
 if(a.status!=='Authorized')return '<p class="small">Simulated authorization · '+esc(a.status)+'</p>';
 return '<div class="note blue"><b>Simulated authorization · '+esc(a.reference)+'</b><p>Revision '+a.revision+' · Evidence '+a.score+'/100 · Net '+cash(a.net)+'</p><p>Finance confirmation required. Balance and holds are rechecked before recording.</p></div>';
}
function settlementList(){
 return title('Settlement eligibility','Finance simulation · Checked on the server at settlement.',button('reportPrint','Print progress report'))+
 '<div class="grid">'+jobs.map(j=>`<article class="card"><h3>${esc(j.vendor)}</h3><p>${esc(j.name)} · ${slot(j)}</p><b>${cash(j.amount)}</b><p>${coloured(paymentState(j))}</p>${authorizationSummary(j)}${moneyButtons(j)}</article>`).join('')+'</div>';
}
function paymentsDesk(list){
 const active=list.filter(j=>j.state!=='Unscheduled');
 const total=groupSum(active),paid=groupSum(active.filter(j=>j.paid)),held=groupSum(active.filter(blockedGate)),eligible=groupSum(active.filter(j=>paymentState(j)==='Eligible'));
 const missing=active.filter(j=>!j.amount).length;
 return deskHeading('Milestone ledger','One INR value per activity. Totals include priced, scheduled work only. All payments are simulated.')+
 escrowPanel()+reconciliation35(active)+deskTiles([['Contracted',cash(total)],['On hold',cash(held)],['Eligible now',cash(eligible)],['Gross settled',cash(paid)]])+
 `<div class="fundBar" aria-label="Recorded, eligible, held and other contracted amounts">${[paid,eligible,held].map(v=>`<span style="width:${total?100*v/total:0}%"></span>`).join('')}</div>
 <p class="small">Unsettled gross · ${cash(total-paid)} · ${missing} live activities without amounts · ${list.length-active.length} drafts excluded</p>
 ${project.board?.budget!=null&&!deskState.vendor&&!deskState.zone?`<div class="note ${total>project.board.budget?'warn':'blue'}">Project budget ${cash(project.board.budget)} · ${total>project.board.budget?'Over budget':'Unallocated'} ${cash(Math.abs(project.board.budget-total))}</div>`:''}
 ${tableBox(['Milestone','Value','Status','Actions'],list.map(j=>`<tr><td><b>${esc(j.site+' · '+j.name)}</b><small>${esc(j.vendor)}</small></td><td>${cash(j.amount)}${j.bill?'<small>Net '+cash(j.bill.net)+' · Retention '+cash(j.bill.retention)+'</small>':''}</td><td>${coloured(j.state==='Unscheduled'?'Draft':paymentState(j))}${j.receipt?'<small>'+esc(j.receipt.ref)+'</small>':''}</td><td>${moneyButtons(j)}</td></tr>`))}
 <details><summary>What releases a payment?</summary><p>A priced milestone needs inspector verification and all earlier sign-offs. An active investigation, required repair or finance hold on this work or its prerequisites blocks release. When approvals are enabled, vendor confirmation, manager endorsement, Finance recommendation and administrator authorization are required. Finance records settlement once. Finance prepares an invoice and funds simulated escrow before settling. Existing signed records retain their prior decisions.</p></details>`;
}
function inspectionDesk(list){
 const records=list.flatMap(j=>j.history.map(r=>({j,r}))).sort((a,b)=>b.r.at.localeCompare(a.r.at));
 const scored=records.filter(({r})=>r.screen);
 const mean=scored.length?Math.round(scored.reduce((s,x)=>s+x.r.screen.score,0)/scored.length):null;
 return deskHeading('Inspection register','All evidence revisions · Reports contain only information available to your role.')+
 deskTiles([['Submissions',records.length],['Mean evidence score',mean==null?'—':mean+'/100'],['Pending inspection',records.filter(x=>x.r.outcome==='In review').length],['Below threshold',scored.filter(x=>!x.r.screen.pass).length]])+
 tableBox(['Activity & revision','Evidence','Location','Inspection','Record'],records.map(({j,r})=>`<tr>
 <td><b>${esc(j.site+' · '+j.name)}</b><small>${esc(j.vendor)} · R${r.rev} · ${istDate(r.at)}</small></td>
 <td>${r.screen?badge(r.screen.score+'/100',r.screen.pass?'good':'bad'):'Legacy'}<small>${r.illustrated?'Illustration':(r.screen?.warnings.length||0)+' visual flags'}</small></td>
 <td>${r.stamps?.length===3?'3 GPS receipts':r.geo?.ok?'GPS checked':r.illustrated?'Rehearsal':'GPS unavailable'}</td><td>${coloured(r.outcome)}<small>${r.screen?esc(r.screen.recommendation):''}</small></td>
 <td>${reportButton(j,r)}${role==='Inspector'?workJump(j.uid,'Review'):''}</td></tr>`));
}
function vendorDesk(model){
 const ranked=model.vendors.slice().sort((a,b)=>(b.score??-1)-(a.score??-1)||b.rated-a.rated||a.name.localeCompare(b.name));
 const vendors=ranked.filter(v=>!deskState.vendor||v.id===deskState.vendor);
 return deskHeading('Vendor performance','Results by company. Drafts are excluded once work is scheduled. A score needs an inspection decision.')+
 tableBox(['Rank','Contractor','Delivery','Performance','Returned','Late','Confirmed defects','Delivery risk'],vendors.map(v=>`<tr>
 <td>${v.score==null?'—':1+ranked.filter(o=>o.score>v.score).length}</td><td><b>${esc(v.name)}</b><br><button class="text" data-vendor-focus="${esc(v.id)}">View activities</button></td>
 <td>${v.done} / ${v.total} verified<small>${v.refusals} declined · ${v.done?Math.round(100*(v.done-v.late)/v.done)+'% on time':'No deliveries'}</small></td>
 <td>${v.score==null?'Unrated':`<strong>${v.score}/100</strong><progress max="100" value="${v.score}"></progress>`}<small>${v.rated} reviewed</small></td>
 <td>${v.failed}</td><td>${v.late}</td><td>${v.defects}</td><td>${coloured(v.risk)}</td></tr>`))+
 `<details open><summary>How to read these scores</summary><p>Equal scores share a rank. Unrated vendors have no rank. Start at 100. Subtract up to 40 points for the share of reviewed activities returned for rework, 30 for the share of verified activities submitted or signed off late and 30 for confirmed repairs per reviewed activity. Unverified complaints have no penalty.</p>
 <p>Scores below 65 flag high risk, below 85 flag watch. Current project blockers can raise risk independently. These are project indicators, not contractor ratings for tender decisions. Review the sample size, work history and delay causes.</p></details>`;
}
function deliveryDesk(model,list){
 const rows=model.rows.filter(r=>(!deskState.zone||r.zone===deskState.zone)&&(!deskState.vendor||r.vendorId===deskState.vendor));
 const filtered=rows.filter(r=>!deskState.filter||r.level===deskState.filter);
 const target=rows.map(r=>r.planned).sort().at(-1),forecast=rows.map(r=>r.finish).sort().at(-1);
 const drift=target?dayCount(target,forecast)-1:0,done=rows.filter(r=>r.closed).length;
 const count=k=>rows.filter(r=>r.level===k).length;
 const percent=rows.length?Math.round(100*done/rows.length):0;
 const options=[['','All'],['High','High risk'],['Watch','Watch'],['On track','On track']];
 const groups=project.zones.filter(z=>!deskState.zone||z.code===deskState.zone).map(z=>({z,rows:rows.filter(r=>r.zone===z.code)})).filter(g=>g.rows.length);
 const riskCount=count('High');
 return deskHeading('Delivery outlook',model.live?'All scheduled activity · IST · Current approved dates and a separate planning estimate.':'Draft preview · Schedule work to activate the plan.')+
 `<div class="forecastHero"><div><small>Projected finish</small><strong>${formatDay(forecast)}</strong><span>Plan · ${formatDay(target)}${drift?' · '+(drift>0?'+':'')+drift+' days':''}</span></div>
 <div class="donut" style="--pct:${percent}%"><strong>${percent}%</strong></div><div><small>Verified</small><strong>${done} / ${rows.length}</strong><span>${riskCount} high risk · ${count('Watch')} watch</span></div></div>
 <h3>Zone progress</h3>
 ${groups.map(({z,rows:a})=>`<div class="zoneTrack"><b>${esc(z.code+' · '+z.name)}</b><div>${a.map(r=>`<span class="${r.closed?'done':r.level==='High'?'red':r.level==='Watch'?'amber':'blue'}" title="${esc(r.name+' · '+r.level)}"></span>`).join('')}</div><small>${a.filter(r=>r.closed).length} / ${a.length} verified</small></div>`).join('')}
 <p class="small">Each segment is one activity. Green shows verification, red high risk, amber watch and blue remaining work.</p>
 <div class="flex space filterSet">${options.map(([key,name])=>`<button aria-pressed="${deskState.filter===key}" data-risk="${key}">${name} · ${key?count(key):rows.length}</button>`).join('')}</div>
 ${tableBox(['Work','Risk','Planned finish','Projected finish','Reason',''],filtered.map(r=>`<tr>
 <td><b>${esc(r.zone+' · '+r.name)}</b><small>${esc(r.vendor)} · ${esc(r.state)}</small></td><td>${coloured(r.level)}</td><td>${formatDay(r.planned)}</td>
 <td><b>${formatDay(r.finish)}</b>${r.slip?'<small class="slip">+'+dayText(r.slip)+'</small>':''}</td><td>${esc(r.reasons.join(' · ')||'No current flag')}</td><td>${workJump(r.uid)}</td></tr>`))}
 <details><summary>How the forecast works</summary><p>For active work, elapsed calendar days divided by reported progress estimates total duration. The forecast allows for overdue work, pending extensions and delays on earlier jobs in the same zone. With no progress data, it uses planned dates. Completed field work uses the inspector’s decision date. Estimates never reschedule work.</p>
 <p>Three or more days of slippage, a declined job, rework or an investigation hold triggers high risk. Pending confirmations, shorter slips and reported delays trigger watch. Rehearsals use sample dates.</p></details>`;
}
function renderDesk(){
 const tabs={work:'Workspace',map:'Zone map'};
 if(['Planner','Inspector','Vendor'].includes(role))tabs.photo='Photo verification';
 if(role==='Vendor')tabs.kit='Field kit';
 if(role==='Planner')Object.assign(tabs,{timeline:'Timeline',delivery:'Analytics',vendors:'Vendors'});
 if(['Planner','Inspector','Vendor'].includes(role))Object.assign(tabs,{handover:'Handovers',inspections:'Inspections'});
 if(['Planner','Finance'].includes(role))tabs.payments='Payments';
 if(role==='Planner'||role==='Inspector')tabs.community='Citizen reports';
 if(role==='Planner')Object.assign(tabs,{command:'Command centre',present:'Presentation'});
 if(project.controlled&&!['Citizen','Inspector'].includes(role))tabs.approvals='Approvals';
 if(account.id==='controller'){for(const key of Object.keys(tabs))if(key!=='work')delete tabs[key];tabs.work='Approvals';}
 const ds=deskState;
 if(!(ds.tab in tabs))ds.tab='work';
 const tab=ds.tab,box=$('#insights');
 $('#workspace').classList.toggle('showDesk',tab!=='work');
 renderTools(tabs);
 trackControls35(tab);
 box.hidden=tab==='work'||tab==='map';
 if(box.hidden){
  box.innerHTML='';
  if(tab==='map')requestAnimationFrame(()=>{
   if(!liveMap||deskState.tab!=='map')return;
   liveMap.map.invalidateSize({animate:false});
   if(liveMap.fitOnOpen){liveMap.fitOnOpen=false;$('#fit').click();}
  });
  return;
 }
 if(tab==='approvals'){box.innerHTML=ReviewQueue.panel();return;}
 if(tab==='photo'){
  if(!$('#photoOutput')){box.innerHTML='<section class="panel">'+verificationPanel()+'</section>';photoControls26();}
  return;
 }
 if(!project.vendors.some(v=>v.id===ds.vendor))ds.vendor='';
 if(tab==='vendors'||!project.zones.some(z=>z.code===ds.zone))ds.zone='';
 const list=allWork().filter(j=>(role!=='Vendor'||j.vendorId===account.id)&&(!ds.vendor||j.vendorId===ds.vendor)&&(!ds.zone||j.site===ds.zone));
 const opt=(id,name,current)=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(name)}</option>`;
 const filters=(role==='Vendor'?'':`<select aria-label="Filter by contractor" data-scope="vendor"><option value="">All vendors</option>${project.vendors.map(v=>opt(v.id,v.name,ds.vendor)).join('')}</select>`)+(tab==='vendors'?'':`<select aria-label="Filter by zone" data-scope="zone"><option value="">All zones</option>${project.zones.map(z=>opt(z.code,z.code+' · '+z.name,ds.zone)).join('')}</select>`);
 const pages={timeline:schedulePanel,command:commandPanel,handover:handoverPanel,kit:kitPanel,present:presentPanel,community:communityPanel};
 if(pages[tab]){
  box.innerHTML='<section class="panel">'+pages[tab]()+'</section>';
  if(tab==='command')cityControls();
  if(tab==='kit')kitControls();
  return;
 }
 const content=tab==='payments'?paymentsDesk(list):tab==='inspections'?inspectionDesk(list):tab==='vendors'?vendorDesk(deliveryModel(project,todayIST())):deliveryDesk(deliveryModel(project,todayIST()),list);
 box.innerHTML=`<section class="panel"><div class="flex deskFilters">${filters}</div>${content}</section>`;
 box.querySelectorAll('[data-scope]').forEach(s=>s.onchange=()=>{ds[s.dataset.scope]=s.value;renderDesk();});
 const table=box.querySelector('table'),exp=$('#deskExport');
 exp.disabled=!table;
 exp.onclick=()=>{
  const cell=v=>'"'+(/^\s*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';
  const data=Array.from(table.rows,row=>Array.from(row.cells).filter((c,i)=>tab==='vendors'||i<row.cells.length-1).map(c=>{
   const clone=c.cloneNode(true);
   clone.querySelectorAll('button,progress').forEach(x=>x.remove());
   clone.querySelectorAll('small').forEach(x=>x.prepend(' · '));
   return cell(clone.textContent.trim());
  }).join(',')).join('\r\n');
  saveLocalFile('InfraPulse-'+tab+'-'+todayIST()+'.csv','text/csv;charset=utf-8','\ufeff'+data);
 };
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-desk],[data-ledger],[data-jump],[data-risk],[data-vendor-focus]');if(!b||!shared)return;
 const d=b.dataset;
 if(d.ledger==='sandbox'){
  const {j}=findPackage(d.uid);
  if(j?.canTestTransfer&&confirm('Mirror '+cash(j.receipt.net)+' to the configured Stripe test account? No real funds move.'))
   sendTeam('sandbox',{i:j.i,zone:j.site,ref:j.receipt.ref});
  return;
 }
 if(d.ledger==='fund')return accountingSheet(null,'fund');
 if(d.ledger){const {j}=findPackage(d.uid);if(j)moneyForm(j,d.ledger);return;}
 if(d.jump){openActivity(d.jump);return;}
 if(d.desk&&sheet.open)sheet.close();
 if(d.desk)Object.assign(deskState,{tab:d.desk,filter:'',zone:'',vendor:''});
 if(d.vendorFocus)Object.assign(deskState,{tab:'delivery',vendor:d.vendorFocus,zone:'',filter:''});
 if(d.risk!==undefined)deskState.filter=d.risk;
 renderDesk();
 if(d.vendorFocus)$('#insightNav').scrollIntoView({block:'start'});
});
