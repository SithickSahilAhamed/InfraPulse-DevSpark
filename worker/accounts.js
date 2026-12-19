// Account data is separate from project documents, stage history and invite links.
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const digest=async key=>hex(await crypto.subtle.digest('SHA-256',enc.encode('vendor-session/'+key)));
function requireThat(ok,message,status=400){
 if(!ok)throw Object.assign(new Error(message),{status});
}
function username(raw){
 const name=typeof raw==='string'?raw.trim().toLowerCase():'';
 requireThat(/^[a-z0-9][a-z0-9._-]{3,39}$/.test(name),'Use 4–40 letters, digits, dots, underscores or hyphens. Start with a letter or digit.');
 return name;
}
function validPassword(pass){
 requireThat(typeof pass==='string'&&pass.trim().length>=12&&pass.length<=128,'Use a password of 12–128 characters.');
}
async function verifyValue(pass,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),hash:'SHA-256',iterations:100000},key,256));
}
function equal(a,b){
 const x=enc.encode(a),y=enc.encode(b);
 if(crypto.subtle.timingSafeEqual)return crypto.subtle.timingSafeEqual(x,y);
 let n=x.length^y.length;for(let i=0;i<x.length;i++)n|=x[i]^y[i];return n===0;
}
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const one=(db,sql,...args)=>stmt(db,sql,...args).first();
export async function planAccounts(db,project,body,before={vendors:[]}){
 const added=project.vendors.filter(v=>!before.vendors.some(old=>old.id===v.id));
 const removed=before.vendors.filter(old=>old.username&&!project.vendors.some(v=>v.id===old.id));
 const entries=body.op==='vendorRename'?[[project.vendors.find(v=>v.id===body.vendorId),body.login]]:
  added.map((v,i)=>[v,body.op==='assign'?body.login:body.vendors?.[body.vendors.length-added.length+i]?.login]);
 const seen=new Set(before.vendors.map(v=>v.username).filter(Boolean));
 const writes=[];
 for(const [v,login] of entries){
  if(!login)continue; // existing link-only projects and built-in rehearsal fixtures
  requireThat(v&&!v.username,'This vendor already has a sign-in.');
  const name=username(login.username);
  requireThat(!seen.has(name),'Use a different username for each vendor on this project.');
  seen.add(name);
  const found=await one(db,'SELECT username FROM ip_accounts WHERE username=?',name);
  if(login.mode==='existing'){
   requireThat(found,'Vendor username not found. Check the spelling or create a new login.');
  }else{
   requireThat(login.mode==='new'&&!found,'Username unavailable. Link the existing vendor or choose another username.');
   validPassword(login.password);
   const salt=random(),value=await verifyValue(login.password,salt);
   writes.push(stmt(db,'INSERT INTO ip_accounts(username,salt,verifier,starter) SELECT ?,?,?,1 WHERE changes()=1',name,salt,value));
  }
  v.username=name;
  writes.push(stmt(db,'INSERT INTO ip_members(team,vendor,username) SELECT ?,?,? WHERE changes()=1',project.id,v.id,name));
 }
 for(const v of removed)writes.push(stmt(db,'DELETE FROM ip_members WHERE team=? AND vendor=? AND changes()=1',project.id,v.id));
 return writes;
}
export async function hasMembership(db,id,role,key){
 return !!await one(db,'SELECT 1 FROM ip_sessions s JOIN ip_members m ON m.username=s.username WHERE s.digest=? AND s.expires>? AND m.team=? AND m.vendor=?',await digest(key),Date.now(),id,role);
}
async function projectList(db,name){
 const row=await one(db,`SELECT json_group_array(json_object('id',t.id,'role',m.vendor,
 'name',json_extract(t.data,'$.name'),'road',json_extract(t.data,'$.road'),'pin',json_extract(t.data,'$.pin'),
 'jobs',(SELECT json_group_array(json_object('zone',json_extract(z.value,'$.code'),
    'name',json_extract(j.value,'$.name'),'state',json_extract(j.value,'$.state'),
    'start',json_extract(j.value,'$.startDate'),'end',json_extract(j.value,'$.endDate')))
    FROM json_each(t.data,'$.zones') z,json_each(z.value,'$.jobs') j
    WHERE json_extract(j.value,'$.vendorId')=m.vendor))) AS items
 FROM ip_members m JOIN ip_team t ON m.team=t.id WHERE m.username=?`,name);
 return JSON.parse(row.items).map(item=>({...item,jobs:typeof item.jobs==='string'?JSON.parse(item.jobs):item.jobs}));
}
async function throttle(db,name,ip){
 const time=Date.now(),period=600000,window=Math.floor(time/period);
 for(const [who,limit] of [['user/'+name,10],['ip/'+ip,60]]){
  const bucket=await digest(who+'/'+window);
  const row=await one(db,'INSERT INTO ip_attempts(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',bucket,(window+1)*period);
  requireThat(row.hits<=limit,'Too many attempts. Try again in 10 minutes.',429);
 }
}
export async function vendorApi(db,request,b){
 const token=request.headers.get('x-infra-key')||'',now=Date.now();
 const denied='Sign in again to open your projects.';
 let name,session;
 if(b.op==='vendorLogin'){
  name=username(b.username);
  await throttle(db,name,request.headers.get('cf-connecting-ip')||'preview');
  const error='Check your vendor username and password.';
  requireThat(typeof b.password==='string'&&b.password.length<=128,error,401);
  const row=await one(db,'SELECT salt,verifier,starter FROM ip_accounts WHERE username=?',name);
  const hash=await verifyValue(b.password,row?.salt||random());
  requireThat(row&&equal(hash,row.verifier),error,401);
  if(row.starter){
   if(!b.nextPassword)return {activate:true};
   validPassword(b.nextPassword);
   requireThat(b.password!==b.nextPassword,'Choose a different personal password.');
   const salt=random(),value=await verifyValue(b.nextPassword,salt);
   const result=await stmt(db,'UPDATE ip_accounts SET salt=?,verifier=?,starter=0 WHERE username=? AND verifier=? AND starter=1',salt,value,name,row.verifier).run();
   requireThat(result.meta.changes===1,error,401);
  }
  session=random();
  await db.batch([stmt(db,'DELETE FROM ip_sessions WHERE expires<=?',now),stmt(db,'DELETE FROM ip_attempts WHERE expires<=?',now),
   stmt(db,'INSERT INTO ip_sessions(digest,username,expires) VALUES (?,?,?)',await digest(session),name,now+43200000)]);
 }else{
  const key=await digest(token);
  if(b.op==='vendorLogout'){
   await stmt(db,'DELETE FROM ip_sessions WHERE digest=?',key).run();return {ok:true};
  }
  const row=await one(db,'SELECT username FROM ip_sessions WHERE digest=? AND expires>?',key,now);
  requireThat(row,denied,401);
  name=row.username;
  if(b.op==='vendorProfile'){
   const p=b.profile||{};
   const profile={name:String(p.name||'').trim().slice(0,64),company:String(p.company||'').trim().slice(0,64),
    lang:['en','ta','hi','te','ml','kn'].includes(p.lang)?p.lang:'en',theme:['light','dark','system'].includes(p.theme)?p.theme:'system',
    large:!!p.large,alerts:p.alerts!==false,motion:!!p.motion};
   await stmt(db,'UPDATE ip_accounts SET profile=? WHERE username=?',JSON.stringify(profile),name).run();
   return {profile};
  }
 }
 const user=await one(db,'SELECT profile FROM ip_accounts WHERE username=?',name);
 return {username:name,session,profile:JSON.parse(user.profile),projects:await projectList(db,name)};
}
