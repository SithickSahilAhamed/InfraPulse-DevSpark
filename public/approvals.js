'use strict';
const ReviewQueue=(()=>{
 const actions={
  'Vendor review':['accept','clarify','dispute'],Clarification:['answer'],Disputed:['resolve'],
  'Manager review':['endorse','returnReport'],'Vendor invoice':['invoice'],
  'Net confirmation':['confirmNet','challengeNet'],'Finance review':['recommend','decline'],
  'Admin review':['authorize','reject'],Recorded:['reconcile']
 };
 const names={accept:'Accept report',clarify:'Ask for clarification',dispute:'Raise dispute',answer:'Reply to vendor',resolve:'Propose resolution',endorse:'Endorse work',returnReport:'Return to vendor',invoice:'Submit invoice',confirmNet:'Confirm net amount',challengeNet:'Dispute terms',recommend:'Recommend payment',decline:'Return invoice',authorize:'Authorize simulation',reject:'Return to Finance',reconcile:'Reconcile receipt'};
 const steps=['Vendor review','Manager review','Vendor invoice','Finance billing','Net confirmation','Finance review','Admin review','Authorized','Recorded','Reconciled'];
 const owner=phase=>['Vendor review','Net confirmation','Vendor invoice'].includes(phase)?'Vendor':['Manager review','Clarification','Disputed'].includes(phase)?'Project Manager':phase==='Admin review'?'Administrator':phase==='Reconciled'?'Complete':'Finance';
 function report(j){
  const r=j.history.at(-1),a=j.approval;
  return [project.name,j.site+' · '+j.name+' · '+j.vendor,'Revision '+a.rev+' · '+r.outcome+' · '+local(r.decision),r.reason,
   ...(r.assessment?.rows||[]).map(x=>x.label+' — '+x.status+' · '+x.reason),r.assessment?.origin,
   ...(r.assessment?.stages||[]).map(x=>x.stage+' · '+x.note),
   'Work order '+cash(j.amount)+' · '+a.phase,a.invoice?'Invoice '+a.invoice:'',
   j.bill?'Net '+cash(j.bill.net)+' · Retention '+cash(j.bill.retention)+' · Penalty '+cash(j.bill.penalty)+' · '+j.bill.reason:'',
   j.receipt?'Simulation '+j.receipt.ref+' · '+local(j.receipt.at):'No funds transferred'].filter(Boolean).join('\n');
 }
 function card(j){
  const a=j.approval,phase=a.phase,who=owner(phase),step=Math.max(0,steps.indexOf(phase));
  const mine=account.id==='controller'?'Administrator':role==='Planner'?'Project Manager':role;
  const controls=mine===who?(actions[phase]||[]).map((key,i)=>'<button class="'+(i?'':'primary')+'" data-review="'+key+'">'+names[key]+'</button>').join(''):'';
  const ledger=mine==='Finance'&&['Finance billing','Authorized'].includes(phase)?moneyButtons(j):'';
  const funded=project.escrow?.available,net=j.bill?.net;
  const balance=project.board?.budget==null?null:project.board.budget-allWork().reduce((s,o)=>s+(o.receipt?.amount||0),0);
  const checks=[j.gate!=='Eligible'?j.gate:'',balance!=null&&balance<j.amount?'Over budget':'',funded!=null&&funded<(net??j.amount)+ (j.bill?.retention||0)?'Funding needed':''].filter(Boolean);
  const recommendation=net!=null&&!j.paid&&funded!=null?'<p>'+esc(checks.length?'Hold · '+checks.join(' · '):'Within funding limits · Check all manual findings before approval.')+' Remaining budget '+(balance==null?'unset':cash(balance))+' · Available '+cash(funded)+'</p>':'';
  return `<article class="evidenceReview" data-approval="${esc(j.uid)}">
   <div class="flex between"><strong>${esc(j.site+' · '+j.name)}</strong>${coloured(phase)}</div>
   <p>${esc(j.vendor)} · ${cash(j.amount)} · ${esc(a.invoice||'Awaiting invoice')}</p>
   <progress class="approvalMeter" aria-label="Review steps completed" max="10" value="${step+1}"></progress>
   <p><b>${who}</b> · ${esc(phase)}${net!=null?' · Net '+cash(net):''}</p>
   ${recommendation}
   <details><summary>Signed inspection and payment details</summary><p style="white-space:pre-line">${esc(report(j))}</p>
   <button data-review="email">Preview email</button></details>
   <details><summary>Messages and decisions (${a.history.length})</summary>
    ${a.history.slice().reverse().map(h=>'<p><b>'+esc(h.role==='admin'?'Project Manager':h.role==='controller'?'Administrator':h.role.startsWith('vendor')?j.vendor:'Finance')+' · '+esc(names[h.action]||h.phase)+'</b> · '+esc(local(h.at))+'<br>'+esc(h.note)+'</p>').join('')}
   </details>${a.history.length?'<p>Latest · '+esc(a.history.at(-1).note)+'</p>':''}
   <div class="flex space">${controls}${ledger}</div></article>`;
 }
 function panel(){
  const list=allWork().filter(j=>j.approval&&j.state==='Verified');
  return '<section class="panel"><h2>'+(account.id==='controller'?'Administrator · ':'')+'Approvals</h2><p>Inspector sign-off → Vendor → Project Manager → Invoice → Finance → Administrator → Simulated settlement</p>'+
   (list.map(card).join('')||'<p>Signed inspections will appear here. No payments are pending.</p>')+'</section>';
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-review]');if(!shared||!b)return;
  const j=findPackage(b.closest('[data-approval]').dataset.approval).j,action=b.dataset.review;
  const summary='<p style="white-space:pre-line">'+esc(report(j))+'</p>';
  if(action==='email'){
   openSheet('Email preview',summary+'<p>Choose authorized recipients in your email app and verify the addresses before sending.</p><a href="mailto:?subject='+encodeURIComponent('Inspection · '+j.site)+'&body='+encodeURIComponent(report(j))+'">Confirm and open email draft</a>');return;
  }
  const input=action==='invoice'?'<label>Invoice number<input id="refInput" required maxlength="48"></label><label>Invoice total (₹)<input id="totalInput" type="number" min="1" required></label>':'';
  openSheet(names[action],summary+'<form id="reviewMessage">'+input+'<label>Message to the review team<textarea required maxlength="400" id="messageInput"></textarea></label><button>Preview</button></form><div id="confirmMessage"></div><p id="planError" role="alert"></p>');
  const form=$('#reviewMessage'),preview=$('#confirmMessage');
  form.oninput=()=>preview.replaceChildren();
  form.onsubmit=event=>{
   event.preventDefault();
   const body={zone:j.site,i:j.i,action,note:$('#messageInput').value.trim(),invoice:$('#refInput')?.value,amount:$('#totalInput')?.valueAsNumber,rev:j.approval.rev,ref:j.receipt?.ref};
   preview.innerHTML='<p><b>'+names[action]+'</b> · '+esc(body.note)+(body.invoice?' · '+esc(body.invoice)+' · '+cash(body.amount):'')+'</p><button class="primary">Confirm and send</button>';
   preview.querySelector('button').onclick=()=>sendTeam('approval',body);
  };
 });
 return {panel};
})();
