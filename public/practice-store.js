'use strict';
// Keep small rehearsals synchronous. Large snapshots are isolated by a tab-only
// reference, with one atomic IndexedDB write for evidence and decisions.
const PracticeStore=(()=>{
 let opening,revision=0;
 function database(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const request=indexedDB.open('InfraPulse.practice',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('snapshots');
   request.onerror=()=>reject(request.error);
   request.onblocked=()=>reject(Error('Storage blocked'));
   request.onsuccess=()=>resolve(request.result);
  });
  return opening;
 }
 async function access(operation){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('snapshots','readwrite');
   const store=tx.objectStore('snapshots');
   tx.onabort=()=>reject(tx.error);
   const request=operation(store);
   tx.oncomplete=()=>resolve(request?.result);
  });
 }
 const prefix='snapshot:';
 const current=()=>sessionStorage.getItem(sessionKey);
 const isLarge=s=>s?.startsWith(prefix);
 async function read(){
  const raw=current();
  if(!isLarge(raw))return JSON.parse(raw);
  const record=await access(store=>store.get(raw));
  if(!record)throw Error('Snapshot unavailable');
  return JSON.parse(record.data);
 }
 async function write(state){
  const id=++revision;
  const data=JSON.stringify(state),old=current();
  try{
   sessionStorage.setItem(sessionKey,data);
   if(isLarge(old))access(store=>store.delete(old)).catch(()=>{});
   return id===revision;
  }catch{
   const key=isLarge(old)?old:prefix+crypto.randomUUID();
   if(!isLarge(old))sessionStorage.setItem(sessionKey,key);
   await access(store=>{
    if(id!==revision)return;
    const cursor=store.openCursor(),at=Date.now();
    cursor.onsuccess=()=>{
     const c=cursor.result;if(!c)return;
     if(c.key!==key&&c.value.at<at-7*86400000)c.delete();
     c.continue();
    };
    return store.put({at,data},key);
   });
   return id===revision;
  }
 }
 return {read,write};
})();
