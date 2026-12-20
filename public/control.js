'use strict';
function renderTools(tabs){
 const desk=deskState.tab;
 const glyph={approvals:'Inspector',photo:'photo',work:'work',timeline:'timeline',map:'map',handover:'handover',payments:'Finance',delivery:'delivery',vendors:'Vendor',inspections:'Inspector',kit:'kit',command:'command',present:'present',community:'Citizen'};
 const bar=$('#insightNav'),current=bar.querySelector('[aria-pressed=true]')?.dataset.desk;
 const all=Object.entries(tabs);
 if(current!==desk||all.length!==bar.querySelectorAll('button').length){
  bar.innerHTML='<div class="railTitle">Project tools</div>'+all.map(([key,v])=>`<button aria-pressed="${key===desk}" data-desk="${key}">${icon(glyph[key])}${v}</button>`).join('')+'<small>TEAM DEVSPARK · V35</small>';
  const on=bar.querySelector('[aria-pressed=true]');
  if(on&&bar.scrollWidth>bar.clientWidth)bar.scrollLeft=on.offsetLeft-16;
 }
 document.body.classList.add('team25');
 $('#workspace').classList.toggle('mapOnly',desk==='map');
 document.body.classList.toggle('projector',desk==='present');
 $('#workspace .eyebrow').textContent=({Planner:'Project management',Inspector:'Quality inspection',Vendor:'Field operations',Finance:'Financial control',Citizen:'Community review'})[role]+'  /  '+(project.rehearsal?'Rehearsal':'Field schedule');
 if(cityMap){cityMap.remove();cityMap=null;}
 const live=allWork().filter(j=>j.state!=='Unscheduled'&&(role!=='Vendor'||j.vendorId===account.id));
 const walk=pendingWalks().filter(t=>t.state==='Disputed').length;
 let html='';
 const goto=(k,v)=>`<button data-desk="${k}">${v}</button>`;
 if(role==='Vendor'){
  const activeWork=live.filter(j=>active(j));
  html=`<div class="roleHead"><div><h2>Today's work</h2><p>${prettyDate(todayIST())} · <span id="queueBadge">${esc(queueStatus())}</span></p></div>${goto('kit','Field kit')}</div>`+
   (activeWork.length?activeWork.map(j=>`<div class="flex between task25"><b>${esc(j.site+' · '+j.name)}</b><span>${j.updates?.at(-1)?.percent||0}% reported</span>${workJump(j.uid,'Update work')}</div>`).join(''):'<p>'+live.filter(j=>j.state==='Scheduled'&&!j.response).length+' awaiting acceptance · '+live.filter(j=>j.state==='Scheduled'&&j.response?.status==='Accepted').length+' accepted</p>');
  html+=live.filter(j=>j.state==='Scheduled').map(j=>`<div class="flex between task25"><b>${esc(j.site+' · '+j.name)}</b><span>${esc(j.response?.status||'Awaiting acceptance')}</span>${workJump(j.uid,'View assignment')}</div>`).join('');
 }else if(role==='Inspector'){
  const pending=live.filter(j=>j.state==='In review');
  html=`<div class="roleHead"><h2>Inspection queue · ${pending.length}</h2>${goto('handover',walk+' disputed handovers')}</div>`+
   pending.map(j=>`<div class="flex between task25"><b>${esc(j.site+' · '+j.name+' · '+j.vendor)}</b>${workJump(j.uid,'Review evidence')}</div>`).join('');
 }else if(account.id==='controller'){
  $('#workspace .eyebrow').textContent='Payment authorization';
 }else if(role==='Finance'){
  html=`<div class="roleHead"><h2>Finance overview</h2>${goto('payments','Manage escrow')}</div>`+
   deskTiles([['Available',cash(project.escrow.available)],['Eligible',live.filter(j=>paymentState(j)==='Eligible').length],['On hold',live.filter(blockedGate).length],['Retention',cash(project.escrow.reserved)]]);
 }else if(role==='Planner'&&walk)html=`<div class="roleHead"><b>${walk} handover disputes need inspection</b>${goto('handover','View disputes')}</div>`;
 if(project.controlled&&['Vendor','Planner','Finance'].includes(role)&&account.id!=='controller'){
  const count=live.filter(j=>j.approval&&j.state==='Verified'&&j.approval.phase!=='Reconciled').length;
  if(count)html+='<div class="flex between"><b>'+count+' open payment reviews</b>'+goto('approvals','Review approvals')+'</div>';
 }
 if(!project.controlled&&role==='Planner')html+='<button id="enableReviews">Enable payment approvals</button>';
 $('#roleView').innerHTML=html?'<section class="panel">'+html+'</section>':'';
 if($('#enableReviews'))$('#enableReviews').onclick=()=>{
  if(confirm('Enable vendor, manager, finance and administrator approval for every unpaid milestone? This clears unsettled draft invoices and cannot be undone. Invite the administrator using Invite team.'))sendTeam('enableReviews');
 };
}
function communityPanel(){
 const items=project.zones.flatMap(z=>z.reports.map(r=>({r,j:z.jobs[r.i]}))).filter(o=>o.r.public);
 const urgent=r=>!r.closed&&(r.escalation||Date.now()-Date.parse(r.at)>=172800000);
 return deskHeading('Citizen reports','Reports from public QR boards. Residents can request a second review using their private tracking code.',false)+
 deskTiles([['Received',items.length],['Escalated',items.filter(o=>urgent(o.r)).length],['Closed',items.filter(o=>o.r.closed).length],['Confirmed by resident',items.filter(o=>o.r.feedback?.answer==='resolved').length]])+
 (items.length?tableBox(['Report','Issue','Review','Feedback','Activity'],items.reverse().map(({j,r})=>`<tr><td>${esc(r.id)}<small>${istDate(r.at)}</small></td><td>${esc(r.category)}<small>${esc(r.reason)}</small>${comparisonLog(r)}</td><td>${r.closed?'Closed':urgent(r)?'Escalated':r.repair?'Repair ordered':r.hold?'Investigation':'Awaiting review'}</td><td>${esc(r.feedback?.note||'—')}</td><td>${workJump(j.uid)}</td></tr>`)):'<p class="emptyDesk">No public reports yet.</p>');
}
function presentPanel(){
 const data=briefData(project),m=deliveryModel(project,todayIST()),walks=pendingWalks(),live=allWork().filter(j=>j.state!=='Unscheduled');
 const pct=data.total?Math.round(100*data.done/data.total):0;
 const pages=[
 ['Delivery overview','Verified milestones',pct+'%',[['Verified',data.done+' / '+data.total],['Zones',data.zones.length],['Projected finish',formatDay(data.finish)],['High risk',data.risk]]],
 ['Quality and handovers','Signed transfers',walks.filter(t=>t.state==='Signed').length+' / '+walks.length,[['In review',live.filter(j=>j.state==='In review').length],['In rework',live.filter(j=>j.state==='Rework').length],['Disputed',walks.filter(t=>t.state==='Disputed').length],['Open reports',data.open]]],
 ['Financial overview','Simulated spend',cash(data.spend),[['Budget',cash(data.budget)],['Contracted',cash(groupSum(live))],['Available',cash(project.escrow.available)],['Retained',cash(project.escrow.reserved)]]]
 ];
 const [caption,metric,value,stats]=pages[showScene];
 return `<div class="briefing"><div class="flex between"><b>InfraPulse  /  ${project.rehearsal?'Team rehearsal':'Field demo'} · ${shared.connected?'Live':'Reconnecting'}</b><div class="flex"><button data-tour>Run guided demo</button><button data-desk="work">Exit presentation</button></div></div>
 <h1>${esc(project.name)}</h1><p>${caption} · ${esc(data.department)} · ${prettyDate(todayIST())}</p>
 <div class="bigNumber"><div><b>${metric}</b><strong>${esc(value)}</strong></div><img src="${roadScene(-1,false,zone.code)}" alt="Illustrated corridor"></div>
 ${deskTiles(stats)}<div class="flex space">${pages.map((s,i)=>'<button aria-pressed="'+(i===showScene)+'" data-slide="'+i+'">'+s[0]+'</button>').join('')}</div>
 <p>Management demo · Estimates and simulated payments · Use the left and right arrow keys to navigate. Esc exits.</p></div>`;
}
document.addEventListener('keydown',e=>{
 if(deskState.tab!=='present'||sheet.open||$('#tour35')?.open)return;
 if(e.key==='Escape')deskState.tab='work';
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight')showScene=(showScene+(e.key==='ArrowLeft'?2:1))%3;
 else return;
 renderDesk();
});
document.addEventListener('click',e=>{
 if(e.target.dataset.slide!=null){showScene=Number(e.target.dataset.slide);renderDesk();}
 if(e.target.closest('[data-desk]'))window.scrollTo(0,0);
});

