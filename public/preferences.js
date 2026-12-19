'use strict';
const defaults=()=>({name:'',company:'',lang:$('#startLang')?.value||'en',theme:'system',large:false,motion:false,alerts:true});
let displayPrefs={},activeProfile='';
const languageOptions=()=>Object.entries(uiLanguages).map(([code,name])=>`<option value="${code}">${name}</option>`).join('');
function profileId(){
 if(shared&&role==='Vendor'&&portalKey())return 'member.'+account.id;
 return (shared?'shared.'+project.id:'practice')+'.'+account.id;
}
function remembered(key){
 try{return JSON.parse(localStorage.getItem('ip.pref.'+key))||{};}catch{return {};}
}
function saveDevice(key,data){
 try{localStorage.setItem('ip.pref.'+key,JSON.stringify(data));return true;}catch{return false;}
}
function applyPreferences(value){
 displayPrefs=value;
 const root=document.documentElement;
 root.dataset.theme=value.theme;
 root.classList.toggle('night',value.theme==='dark'||(value.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches));
 root.classList.toggle('reader',!!value.large);root.classList.toggle('calm',!!value.motion);
 root.classList.toggle('quiet',!value.alerts);
 $('#startLang').value=value.lang;
 setLanguage(value.lang);
 const label=$('#identity strong');
 if(account&&label){
  label.textContent=value.name?value.name+' · '+account.label:account.label;
  label.title=value.company||'';
 }
}
function loginPreferences(){
 activeProfile='';
 $('#startLang').hidden=false;
 applyPreferences({...defaults(),lang:'en',...remembered('device')});
}
function initPreferences(){
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(displayPrefs.theme==='system')applyPreferences(displayPrefs);});
 $('#startLang').innerHTML=languageOptions();
 $('#startLang').onchange=e=>{
  const lang=e.target.value;saveDevice('device',{...remembered('device'),lang});
  applyPreferences({...displayPrefs,lang});
 };
 loginPreferences();
}
async function loadProfile(){
 if(role!=='Vendor'||!portalKey())return;
 const id=profileId();
 try{
  const data=await requestTeam({op:'vendorProjects'},portalKey());
  if(activeProfile===id)applyPreferences({...defaults(),...data.profile});
 }catch{notice('Unable to load profile. Open My projects to reconnect.',true);}
}
function preferencesFrame(){
 $('#startLang').hidden=true;
 const id=profileId(),vendor=role==='Vendor'&&portalKey()&&shared;
 if(id!==activeProfile){
  activeProfile=id;
  displayPrefs={...defaults(),...remembered('device'),...(vendor?{}:remembered(id))};
 }
 const host=$('nav .flex:last-child');
 host.insertAdjacentHTML('afterbegin',`${vendor?'<button type="button" id="myProjectMenu">My projects</button>':''}<button type="button" id="profileButton">Profile</button><button type="button" id="settingsButton">Settings</button>`);
 $('#profileButton').onclick=()=>profileSheet('profile');
 $('#settingsButton').onclick=()=>profileSheet('settings');
 if(vendor)$('#myProjectMenu').onclick=loadVendorProjects;
 applyPreferences(displayPrefs);
}
function profileSheet(tab){
 const vendor=shared&&role==='Vendor'&&portalKey();
 const username=vendor?contractorById(account.id)?.username:!shared?account.id:'';
 const title={Planner:'Project Manager',Vendor:'Vendor',Finance:'Finance',Citizen:'Citizen',Inspector:'Inspector'}[role];
 const pref=displayPrefs;
 openSheet('Profile & settings',`<form id="profileForm">
  <div class="accountCard"><span class="avatar" translate="no">${esc(Array.from(pref.name||account.label)[0].toUpperCase())}</span>
  <div><b>${title}</b> <span translate="no">${username?'@'+esc(username):''}</span><p translate="no">${esc(project.name)}</p></div></div>
  <div class="flex prefTabs"><button type="button" data-pref="profile">Profile</button><button type="button" data-pref="settings">Settings</button></div>
  <section id="prefProfile">
   <label>Display name<input id="prefName" maxlength="64" value="${esc(pref.name)}" placeholder="${esc(account.label)}"></label>
   <label>Organisation<input id="prefCompany" maxlength="64" value="${esc(pref.company)}" placeholder="${vendor?esc(account.label):''}"></label>
   <p>${account.description||'View assignments and submit evidence.'}</p>
   ${vendor?'<button type="button" id="pickFromProfile">My projects</button>':''}
  </section>
  <section id="prefSettings">
   <div class="fields"><label>Language<select id="prefLang" translate="no">${languageOptions()}</select></label>
   <label>Theme<select id="prefTheme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div>
   <label class="checkPref"><input type="checkbox" id="prefLarge" ${pref.large?'checked':''}> Larger text</label>
   <label class="checkPref"><input type="checkbox" id="prefMotion" ${pref.motion?'checked':''}> Reduce motion</label>
   ${shared&&role!=='Citizen'?`<label class="checkPref"><input type="checkbox" id="prefAlerts" ${pref.alerts?'checked':''}> Live update banners</label>`:''}
   <p>Project time · India (IST)</p>
  </section>
  <p class="small">${vendor?'Saved across your vendor account.':'Saved on this device for this role.'}</p>
  <p id="prefError" role="alert"></p>
  <div class="flex between"><button type="button" id="prefReset">Reset preferences</button><button class="primary" type="submit">Save changes</button></div>
 </form>`);
 const form=$('#profileForm');
 const show=next=>{
  $('#prefSettings').hidden=next!=='settings';$('#prefProfile').hidden=next!=='profile';
  for(const b of form.querySelectorAll('[data-pref]'))b.setAttribute('aria-pressed',String(b.dataset.pref===next));
 };
 for(const b of form.querySelectorAll('[data-pref]'))b.onclick=()=>show(b.dataset.pref);
 show(tab);
 $('#prefLang').value=pref.lang;$('#prefTheme').value=pref.theme;
 if(vendor)$('#pickFromProfile').onclick=()=>{sheet.close();loadVendorProjects();};
 $('#prefReset').onclick=()=>{
  $('#prefLang').value='en';$('#prefTheme').value='system';$('#prefLarge').checked=$('#prefMotion').checked=false;
  if($('#prefAlerts'))$('#prefAlerts').checked=true;
  show('settings');
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  const profile={name:$('#prefName').value.trim(),company:$('#prefCompany').value.trim(),lang:$('#prefLang').value,theme:$('#prefTheme').value,
   large:$('#prefLarge').checked,motion:$('#prefMotion').checked,alerts:$('#prefAlerts')?.checked??true};
  const submit=form.querySelector('[type=submit]');submit.disabled=true;
  try{
   if(vendor)await requestTeam({op:'vendorProfile',profile},portalKey());
   else if(!saveDevice(activeProfile,profile))throw Object.assign(Error('Allow browser storage to save this profile.'),{local:true});
   if(!form.isConnected)return;
   saveDevice('device',{lang:profile.lang});
   sheet.close();applyPreferences(profile);notice('Changes saved.');
  }catch(err){if(form.isConnected)$('#prefError').textContent=friendlyError(err);}
  finally{submit.disabled=false;}
 };
}
