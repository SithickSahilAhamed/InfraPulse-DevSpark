'use strict';
const pendingWalks=()=>project.zones.flatMap(z=>z.handover||[]);
const walkKey=t=>t.uid+':'+t.from;
const walkButton=(t,k,label,primary=false)=>`<button type="button" data-walk="${walkKey(t)}" data-way="${k}" class="${primary?'primary':''}">${label}</button>`;
function handoverPanel(){
 const all=pendingWalks(),ready=all.filter(t=>!['Signed','Awaiting verification'].includes(t.state));
 const actions=t=>{
  const mine=account.id===t.origin,receiver=account.id===t.receiver;
  let s=walkButton(t,'view',t.record?.certificate?'Certificate':'Details');
  if(mine&&t.state==='Awaiting release')s=walkButton(t,'release','Release site',true)+s;
  if(receiver&&t.state==='Awaiting receiver')s=walkButton(t,'receive','Accept site',true)+walkButton(t,'dispute','Dispute')+s;
  if(role==='Inspector'&&t.state==='Disputed')s=walkButton(t,'clear','Repeat walk',true)+walkButton(t,'repair','Order repair')+s;
  return '<div class="flex">'+s+'</div>';
 };
 return deskHeading('Site handovers','Each change of contractor requires a joint site walk after inspection. Both contractors record their findings separately.',false)+
 deskTiles([['Transfers',all.length],['Waiting for work',all.filter(t=>t.state==='Awaiting verification').length],['In progress',ready.length],['Signed',all.filter(t=>t.state==='Signed').length]])+
 (all.length?tableBox(['Zone & outgoing work','Receiving contractor','Clearance','Actions'],all.map(t=>`<tr><td><b>${esc(t.zone+' · '+t.source)}</b><small>${esc(t.sourceVendor)} · R${t.rev}</small></td><td>${esc(t.company)}<small>${esc(t.destination)}</small></td><td>${badge(t.state,t.state==='Signed'?'good':t.state==='Disputed'?'bad':'warn')}${t.record?.dispute?'<small>'+esc(t.record.dispute.note)+'</small>':''}</td><td>${actions(t)}</td></tr>`)):'<p class="emptyDesk">Schedule dependent work for two different contractors in the same zone to start a handover.</p>');
}
function walkNotice(j){
 const list=pendingWalks().filter(t=>(t.uid===j.uid||t.from===j.uid)&&!['Signed','Awaiting verification'].includes(t.state));
 return list.length?`<div class="note warn"><b>Site handover</b><p>${list.map(t=>esc(t.source+' / '+t.destination+' · '+t.state)).join('<br>')}</p><button data-desk="handover">Review handovers</button></div>`:'';
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-walk]');if(!button)return;
 const t=pendingWalks().find(r=>walkKey(r)===button.dataset.walk);if(!t)return;
 const a=button.dataset.way,{j,z}=findPackage(t.uid),source=findPackage(t.from).j;
 const detail=t.record;
 const entry=(name,x)=>x?`<div class="logLine"><b>${name} · ${esc(x.by)}</b><p>${esc(x.note)}</p>${x.walk?'<p>Confirmed · site access, hazards and outstanding work</p>':''}<small>${istDate(x.at)} · ${esc(x.geo?.msg||'No device reading')}</small></div>`:'';
 const info=`<h3>${esc(project.name)} · ${esc(z.code+' · '+z.name)}</h3><p>${esc(t.source+' · '+t.sourceVendor)} · R${t.rev}</p><p>Receiving work · ${esc(t.destination+' · '+t.company)}</p><p>${esc(source.spec)} · ${measurement(source)}</p><p>${esc(t.state)} · ${project.rehearsal?'Rehearsal':'Field record'}</p>${entry('Released',detail?.release)}${entry('Accepted',detail?.receive)}${entry('Disputed',detail?.dispute)}${(t.previous||[]).map(x=>entry('Earlier dispute',x.dispute)+entry(x.result==='repair'?'Repair ordered':'Repeat walk requested',x.retired)).join('')}`;
 if(a==='view')return openSheet(detail?.certificate?'Handover certificate · '+detail.certificate:'Transfer record',info+'<p>Role acknowledgements for this demonstration. No legal signature.</p><button data-act="print" class="primary">Print / Save PDF</button>');
 const vendor=role==='Vendor';
 const label={release:'Release site',receive:'Accept site',dispute:'Dispute condition',repair:'Order repair',clear:'Repeat site walk'}[a];
 openSheet(label,`<form id="walkForm">${info}<label>Condition and next steps<textarea required maxlength="480" id="walkNote"></textarea></label>
 ${vendor?'<label><input type="checkbox" required> We inspected the site together.</label>':''}
 ${vendor&&a!=='dispute'?'<fieldset><legend>Joint inspection record</legend><label><input id="walkAccess" type="checkbox" required> We confirmed safe access for the next crew.</label><label><input id="walkHazards" type="checkbox" required> We checked barriers and outstanding hazards.</label><label><input id="walkScope" type="checkbox" required> We checked the approved scope and recorded any unfinished items.</label></fieldset>':''}
 <p>${vendor&&z.strict?'A current location reading inside the zone is required. ':''}${a==='clear'?'Both crews must sign again.':a==='repair'?'The outgoing crew will need a new inspection.':a==='dispute'?'The next start and unsettled payment are blocked pending inspector review.':''}</p>
 <p id="planError" role="alert"></p><button class="primary">${label}</button></form>`);
 $('#walkForm').onsubmit=async ev=>{
  ev.preventDefault();const f=ev.target;f.querySelector('button').disabled=true;
  try{
   const geo=vendor&&z.strict?await getFix(z):undefined;
   if(!f.isConnected||!sheet.open)return;
   await sendTeam('transfer',{i:j.i,zone:z.code,rev:t.rev,from:t.from,action:a,note:$('#walkNote').value.trim(),checked:true,walk:{access:$('#walkAccess')?.checked,hazards:$('#walkHazards')?.checked,scope:$('#walkScope')?.checked},geo});
  }catch(err){if(f.isConnected)$('#planError').textContent=err.message;}
  finally{f.querySelector('button').disabled=false;}
 };
});
function invoiceSummary(j){
 const r=j.bill;
 return r?`<div class="note blue"><b>Invoice ${esc(r.id)}</b> · R${r.rev}<p>Gross ${cash(r.amount)} · Penalty ${cash(r.penalty)} · Retained ${cash(r.retention)} · Net ${cash(r.net)}</p><p>${esc(r.reason)}</p>${j.receipt?.released?'<p>Retention released · '+istDate(j.receipt.released)+' · '+esc(j.receipt.releaseNote)+'</p>':''}</div>`:'';
}
function escrowPanel(){
 const v=project.escrow;
 if(!v)return '';
 return `<div class="flex between space"><h3>Simulated escrow</h3>${role==='Finance'?'<button data-ledger="fund" class="primary">Record deposit</button>':''}</div>`+deskTiles([['Deposited',cash(v.deposited)],['Available',cash(v.available)],['Retained',cash(v.reserved)],['Released',cash(v.spent)]])+
 `<details><summary>Project funds and deposits</summary><p>The balance covers all zones. Net payout and retained funds must both be covered. Deductions remain available. Earlier V16 settlements are excluded from this balance.</p>${(project.funds||[]).map(f=>'<p>'+istDate(f.at)+' · '+cash(f.amount)+' · '+esc(f.reason)+'</p>').join('')}</details>`;
}
function accountingSheet(j,op){
 const isBill=op==='bill',deposit=op==='fund',label=deposit?'Record deposit':isBill?'Prepare invoice':'Release retention';
 const amount=(id,name,max,value='')=>`<label>${name} (₹)<input type="number" id="${id}" min="${deposit?1:0}" step="1" max="${max}" required value="${value}"></label>`;
 openSheet(label,`<form id="charge"><p>Simulation only. No funds move.</p>${deposit?amount('sum','Deposit',100000000000):'<h3>'+esc(j.name+' · '+j.vendor)+'</h3><p>Contracted · '+cash(j.amount)+'</p>'+invoiceSummary(j)}
 ${isBill?amount('fine','Contract penalty',j.amount-1,j.bill?.penalty||0)+amount('retain','Retention',j.amount-1,j.bill?.retention||0)+'<p id="payNow"></p>':''}
 <label>${deposit?'Deposit reference':isBill?'Billing basis and deduction reasons':'Final clearance note'}<textarea id="memo" required maxlength="200"></textarea></label>
 <p id="planError" role="alert"></p><button class="primary">${label}</button></form>`);
 const f=$('#charge');
 if(isBill){f.oninput=()=>{const net=j.amount-$('#fine').valueAsNumber-$('#retain').valueAsNumber;$('#payNow').textContent=net>0?'Net payment · '+cash(net):'Leave at least ₹1 payable.';f.querySelector('button').disabled=!(net>0);};f.oninput();}
 f.onsubmit=e=>{e.preventDefault();sendTeam(op,{i:j?.i,zone:j?.site||zone.code,amount:deposit?$('#sum').valueAsNumber:j.amount,penalty:$('#fine')?.valueAsNumber,retention:$('#retain')?.valueAsNumber,reason:$('#memo').value.trim()});};
}
