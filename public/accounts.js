'use strict';
const vendorSessionKey='ip.vendor.session.v1';
function portalKey(){
 try{return sessionStorage.getItem(vendorSessionKey)||'';}catch{return '';}
}
function forgetPortal(){
 try{sessionStorage.removeItem(vendorSessionKey);}catch{}
}
function vendorFields(row,previous){
 if(previous?.username){
  row.insertAdjacentHTML('beforeend','<p class="loginBound">Vendor username · <strong translate="no">'+esc(previous.username)+'</strong></p>');
  return;
 }
 row.insertAdjacentHTML('beforeend',`<fieldset class="vendorAccess"><legend>Vendor sign-in</legend>
 <div class="fields"><label>Account<select class="userMode"><option value="new">New vendor account</option><option value="existing">Existing vendor account</option></select></label>
 <label>Username<input class="vendorName" required minlength="4" maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false" pattern="[a-zA-Z0-9][a-zA-Z0-9._\\x2d]{3,39}" placeholder="e.g. southline.work"></label></div>
 <div class="tempEntry"><label>Temporary password<input class="firstPass" type="password" required minlength="12" maxlength="128" autocomplete="new-password" placeholder="12–128 characters"></label>
 <button class="revealPass text" type="button">Show password</button>
 <p>Send these details privately. The vendor sets a personal password at first sign-in.</p></div>
 <p hidden class="existingHint">Enter the vendor’s existing username. Check it carefully before granting project access.</p>
 </fieldset>`);
 const box=row.querySelector('.vendorAccess'),pass=box.querySelector('.firstPass'),toggle=box.querySelector('.revealPass');
 toggle.onclick=()=>{pass.type=pass.type==='password'?'text':'password';toggle.textContent=pass.type==='password'?'Show password':'Hide password';};
 box.querySelector('.userMode').onchange=e=>{
  const linked=e.target.value==='existing';
  box.querySelector('.existingHint').hidden=!linked;
  box.querySelector('.tempEntry').hidden=pass.disabled=linked;
  pass.type='password';pass.value='';toggle.textContent='Show password';
 };
}
function vendorDetails(row){
 const el=row.querySelector('.vendorAccess');
 if(!el||el.disabled)return {};
 const mode=el.querySelector('.userMode').value;
 return {login:{mode,username:el.querySelector('.vendorName').value.trim(),...(mode==='new'?{password:el.querySelector('.firstPass').value}:{})}};
}
async function endVendorSession(){
 const session=portalKey();
 forgetPortal();
 try{sessionStorage.removeItem(authStorage);}catch{}
 if(session)try{await requestTeam({op:'vendorLogout'},session);}catch{}
 location.replace(location.pathname);
}
function openVendorLogin(){
 const modal=$('#portalGate');
 modal.oncancel=null;
 modal.innerHTML=`<div class="flex between"><h2>Vendor sign-in</h2><button type="button" data-close-portal>Close</button></div>
 <p>Use the username and password provided by your project manager.</p>
 <form id="accessForm"><label>Username<input name="username" required maxlength="40" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
 <label>Password<input type="password" name="password" required maxlength="128" autocomplete="current-password"></label>
 <div id="firstUse" hidden><p>First sign-in · Set a personal password to open your projects.</p>
 <label>New password<input type="password" name="nextPassword" disabled required minlength="12" maxlength="128" autocomplete="new-password"></label>
 <label>Confirm password<input type="password" name="repeat" disabled required minlength="12" maxlength="128" autocomplete="new-password"></label></div>
 <p role="alert" id="accessError"></p><button type="submit" class="primary">Sign in</button></form>`;
 modal.onclose=()=>{modal.replaceChildren();};
 modal.querySelector('[data-close-portal]').onclick=()=>modal.close();
 modal.showModal();
 const form=$('#accessForm'),message=$('#accessError'),extra=$('#firstUse'),submit=form.querySelector('button');
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  const data=Object.fromEntries(new FormData(form));
  if(data.nextPassword!==data.repeat){message.textContent='Passwords do not match.';return;}
  message.textContent='';submit.disabled=true;
  try{
   const result=await requestTeam({op:'vendorLogin',username:data.username,password:data.password,nextPassword:data.nextPassword},'');
   if(!modal.open||!form.isConnected)return;
   if(result.activate){
    extra.hidden=false;
    for(const input of extra.querySelectorAll('input'))input.disabled=false;
    submit.textContent='Set password and continue';extra.querySelector('input').focus();return;
   }
   try{sessionStorage.setItem(vendorSessionKey,result.session);}
   catch{message.textContent='Allow tab storage to use your vendor account.';return;}
   form.reset();clearManagerList();
   applyPreferences({...defaults(),...result.profile});
   chooseVendorProject(result);
  }catch(e){message.textContent=friendlyError(e);}
  finally{submit.disabled=false;}
 };
}
async function loadVendorProjects(){
 try{chooseVendorProject(await requestTeam({op:'vendorProjects'},portalKey()));}
 catch(e){
  if(e.status===401){forgetPortal();try{sessionStorage.removeItem(authStorage);}catch{}location.replace(location.pathname);return;}
  if(account)notice(friendlyError(e),true);else $('#joinError').textContent=friendlyError(e);
 }
}
function chooseVendorProject(result){
 const modal=$('#portalGate');
 modal.oncancel=null;
 modal.innerHTML=`<div class="flex between"><h2>My projects</h2><button type="button" id="portalExit">${account?'Close':'Sign out'}</button></div>
 <p><strong translate="no">${esc(result.username)}</strong> · <span>Choose the project you are working on.</span></p>
 <div class="projectMenu">${result.projects.map((p,i)=>{
  const mine=account&&project.id===p.id;
  return `<button class="projectTile" type="button" data-project-choice="${i}" aria-pressed="${!!mine}">
  <span class="flex between"><strong translate="no">${esc(p.name)}</strong><b>${mine?'Current project':'Open project'}</b></span>
  <span translate="no">${esc(p.road+' · '+p.pin+' · '+p.id.slice(0,5))}</span>
  ${p.jobs.map(j=>`<span class="projectJob"><span translate="no">${esc(j.zone+' · '+j.name)}</span> <span>${esc(j.state)}</span> <small>${esc([j.start,j.end].filter(Boolean).join(' – '))}</small></span>`).join('')||'<span>No work assigned yet.</span>'}</button>`;
 }).join('')||'<p>No assigned projects yet. Contact your project manager.</p>'}</div>
 <button id="refreshProjects" class="text" type="button">Refresh projects</button>`;
 if(!modal.open)modal.showModal();
 modal.oncancel=e=>{if(!account)e.preventDefault();};
 $('#portalExit').onclick=()=>account?modal.close():endVendorSession();
 $('#refreshProjects').onclick=loadVendorProjects;
 for(const btn of modal.querySelectorAll('[data-project-choice]'))btn.onclick=()=>{
  if(writing)return;
  const p=result.projects[+btn.dataset.projectChoice];
  if(account&&p.id===project.id){modal.close();return;}
  const key=[p.id,p.role,portalKey()].join('.');
  const z=p.jobs.find(j=>['Active','Rework','Scheduled'].includes(j.state))||p.jobs[0];
  sessionStorage.setItem(authStorage,key+(z?'~'+z.zone:''));
  location.replace(location.pathname);
 };
}
function portalBoot(){
 $('#openVendor').onclick=openVendorLogin;
 if(location.hash.startsWith('#join='))forgetPortal();
 if(!location.hash&&portalKey()&&!sessionStorage.getItem(authStorage))loadVendorProjects();
}
