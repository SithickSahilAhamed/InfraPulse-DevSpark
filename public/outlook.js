'use strict';
// CPM uses the explicit dependency graph, in calendar days, ignoring imposed start dates.
function criticalPlan(p){
 const live=p.zones.some(z=>z.jobs.some(j=>j.state!=='Unscheduled'));
 const tasks=[],collisions=[];
 for(const z of p.zones){
  const index=new Map();
  for(const j of z.jobs){
   if(!j.startDate||!j.endDate||live&&j.state==='Unscheduled')continue;
   const prev=j.needs.map(n=>index.get(n)).filter(Boolean);
   const days=dayCount(j.startDate,j.endDate);
   const early=prev.reduce((v,o)=>Math.max(v,o.early+o.days),0);
   const item={j,z,days,early,prev,next:[],start:j.startDate+'T'+j.start,end:j.endDate+'T'+j.end};
   for(const o of prev)o.next.push(item);
   index.set(j.i,item);tasks.push(item);
  }
 }
 const duration=tasks.reduce((n,o)=>Math.max(n,o.early+o.days),0);
 for(const o of tasks.slice().reverse()){
  o.latest=o.next.reduce((v,x)=>Math.min(v,x.latest),duration)-o.days;
  o.float=o.latest-o.early;
 }
 const groups=new Map();
 for(const o of tasks.slice().sort((a,b)=>a.start.localeCompare(b.start))){
  const key=o.j.vendorId;
  const prev=(groups.get(key)||[]).filter(t=>t.end>o.start);
  if(prev.length)collisions.push([prev.at(-1),o]);
  groups.set(key,[...prev,o]);
 }
 return {duration,tasks,collisions,live};
}
let onlyCritical=false;
function schedulePanel(){
 const {tasks,duration,collisions,live}=criticalPlan(project),plan=deliveryModel(project,todayIST());
 const stats=deskTiles([['Activities',tasks.length],['Critical',tasks.filter(t=>!t.float).length],['Longest chain',duration+' days'],['Crew overlaps',collisions.length]]);
 if(!tasks.length)return '<h2>Project timeline</h2><p>Set work dates to view the Gantt chart.</p>';
 const rows=new Map(plan.rows.map(r=>[r.uid,r]));
 const anchor=tasks.map(o=>o.j.startDate).sort()[0],finish=plan.rows.flatMap(r=>[r.planned,r.finish]).sort().at(-1);
 const span=dayCount(anchor,finish);
 const pos=d=>100*(dayCount(anchor,d)-1)/span;
 const alerts=collisions.map(([a,b])=>`<p class="note warn">${esc(a.j.vendor)} · ${esc(a.z.code+' / '+a.j.name+' overlaps '+b.z.code+' / '+b.j.name)}. Confirm separate crews or revise dates.</p>`).join('');
 return deskHeading('Project timeline',(live?'Scheduled work':'Draft schedule')+' · '+formatDay(anchor)+' to '+formatDay(finish),false)+stats+alerts+delayTools35(tasks,rows)+
 `<div class="flex between space"><h3>Gantt chart</h3><button id="criticalOnly" aria-pressed="${onlyCritical}">${onlyCritical?'Show all work':'Critical path only'}</button></div>
 <p class="small">Teal shows verified work, indigo the critical path, blue other bookings and orange projected overruns.</p>
 <div class="gantt"><div class="gRow"><b>Assignment</b><div class="gTicks">${Array.from({length:Math.min(5,span)},(_,n)=>'<span>'+prettyDate(datePlus(anchor,Math.round(n*(span-1)/Math.max(1,Math.min(5,span)-1))))+'</span>').join('')}</div></div>
 ${tasks.filter(t=>!onlyCritical||!t.float).map(({j,z,prev,float,days})=>{
  const r=rows.get(j.uid),width=100*days/span;
  return `<div class="gRow"><div><button class="text" data-jump="${j.uid}">${esc(z.code+' · '+j.name)}</button><small>${esc(j.vendor)} · ${float?float+'d float':'Critical'}</small></div>
  <div><div class="barRail"><span class="${r.closed?'completed':float?'scheduled':'critical'}" style="left:${pos(j.startDate)}%;width:${width}%"></span>${r.slip?'<span class="forecast" style="left:'+(pos(j.startDate)+width)+'%;width:'+100*r.slip/span+'%"></span>':''}</div>
  <small>${esc(rangeText(j))}${r.slip?' · Forecast '+formatDay(r.finish):''}${prev.length?' · After '+esc(prev.map(t=>t.j.name).join(', ')):''}</small></div></div>`;
 }).join('')}</div><p class="small">Critical paths use contract durations and explicit dependencies in calendar days. Float is the spare time before the longest chain changes. The bars use actual bookings, including gaps. Same-vendor overlaps indicate possible resource conflicts.</p>`;
}
const portfolio=new Map();
// Compare only projects the manager has explicitly opened or linked.
function linkedOverlap(a,b){
 const stamp=t=>t.slice(0,10)+' '+t.slice(10);
 const valid=s=>s.from.length===15&&s.to.length===15&&s.from<s.to;
 let nearby=false;
 for(const z of a.zones)for(const t of b.zones){
  if(!(distance(z,t)<z.radius+t.radius))continue;
  nearby=true;
  for(const x of a.slots.filter(s=>s.zone===z.code&&valid(s))){
   const y=b.slots.find(s=>s.zone===t.code&&valid(s)&&x.from<s.to&&s.from<x.to);
   if(y){
    const from=x.from>y.from?x.from:y.from,to=x.to<y.to?x.to:y.to;
    return 'Overlapping reservations · '+a.name+' '+z.code+' ('+x.name+') and '+b.name+' '+t.code+' ('+y.name+') · '+stamp(from)+' – '+stamp(to)+' IST. Coordinate before dispatch.';
   }
  }
 }
 return nearby?a.name+' and '+b.name+' have intersecting zone boundaries. Check work windows.':'';
}
let pinView='',departmentView='',cityMap=null,showScene=0;
function commandPanel(){
 const records=[{...briefData(project),id:project.id},...Array.from(portfolio,([id,o])=>({...o.data,id,error:o.error}))];
 const pins=[...new Set(records.map(x=>String(x.pin)))].sort();
 if(!pins.includes(pinView))pinView='';
 const selected=records.filter(x=>!pinView||String(x.pin)===pinView);
 const departments=[...new Set(selected.map(x=>x.department))].sort();
 if(!departments.includes(departmentView))departmentView='';
 const display=selected.filter(x=>!departmentView||departmentView===x.department);
 const aggregate=(list,k)=>list.reduce((s,o)=>s+(o[k]||0),0);
 const warnings=[];
 for(const [i,a] of display.entries())for(const b of display.slice(i+1)){
  const overlap=linkedOverlap(a,b);if(overlap)warnings.push(overlap);
  if(a.slots.some(s=>b.slots.some(t=>t.name.toLowerCase()===s.name.toLowerCase()&&s.from<t.to&&t.from<s.to)))warnings.push(a.name+' and '+b.name+' share a contractor name and time window. Confirm crew capacity.');
 }
 return deskHeading('Command centre','Linked Project Manager sessions in this tab. Use fictional projects. Linked data refreshes every 30 seconds.',false)+
 `<div class="flex"><button id="linkSite" class="primary">Link project</button><button id="reloadSites">Refresh projects</button><select id="pinView" aria-label="PIN code"><option value="">All PIN codes</option>${pins.map(v=>'<option value="'+esc(v)+'" '+(v===pinView?'selected':'')+'>PIN '+esc(v)+'</option>').join('')}</select><select id="departmentView"  aria-label="Department"><option value="">All departments</option>${departments.map(v=>'<option '+(v===departmentView?'selected':'')+'>'+esc(v)+'</option>').join('')}</select></div>`+
 deskTiles([['Projects',display.length],['Verified',aggregate(display,'done')+' / '+aggregate(display,'total')],['High risk',aggregate(display,'risk')],['Open reports',aggregate(display,'open')]])+
 riskLegend35(display)+`<div id="cityMap" aria-label="Project locations"></div><p hidden>Street layer unavailable. Use the project list below.</p>${warnings.map(s=>'<p class="note warn">'+esc(s)+'</p>').join('')}`+
 tableBox(['Project','Department','Progress','Forecast','Risk','Session'],display.map(o=>`<tr><td><b>${esc(o.name)}</b><small>PIN ${esc(o.pin)} · ${o.zones.length} zones</small></td><td>${esc(o.department)}</td><td>${o.done} / ${o.total}</td><td>${formatDay(o.finish)}</td><td>${o.risk} high · ${o.open} reports</td><td>${o.id===project.id?'Current':(o.error?'<b>Stale data</b>':'')+'<button data-switch="'+o.id+'">Open</button> <button data-unlink="'+o.id+'">Unlink</button>'}</td></tr>`))+
 '<h3>Department totals</h3>'+tableBox(['Department','Projects','Verified','Listed budgets','Simulated spend'],departments.filter(d=>!departmentView||departmentView===d).map(d=>{
  const list=display.filter(o=>o.department===d);
  return `<tr><td>${esc(d)}</td><td>${list.length}</td><td>${aggregate(list,'done')} / ${aggregate(list,'total')}</td><td>${cash(aggregate(list,'budget'))} · ${list.filter(o=>o.budget==null).length} unset</td><td>${cash(aggregate(list,'spend'))}</td></tr>`;
 }));
}
function cityControls(){
 const sites=[briefData(project),...Array.from(portfolio.values(),o=>o.data)].filter(s=>(!pinView||String(s.pin)===pinView)&&(!departmentView||s.department===departmentView));
 const node=$('#cityMap'),bounds=L.latLngBounds([]);
 cityMap=buildMap(node,[sites[0].zones[0].lat,sites[0].zones[0].lon],13);
 for(const s of sites)for(const z of s.zones){
  const here=L.latLng(z.lat,z.lon),text=esc(s.name+' · '+z.code+' · '+z.name+' · '+z.risk+' · '+z.reports+' open reports');
  const tone=riskColour35[z.risk]||'#536879';
  if(showHeat35&&['High','Watch'].includes(z.risk)){
   const size=Math.min(210,104+z.reports*13+z.high*16+z.watch*6);
   L.marker(here,{interactive:false,keyboard:false,zIndexOffset:-300,icon:L.divIcon({className:'spot35',iconSize:[size,size],html:'<div style="--heat:'+tone+'"></div>'})}).addTo(cityMap);
  }
  bounds.extend(here.toBounds(2*z.radius));
  L.circle(here,{radius:z.radius,color:tone,fillOpacity:.24}).addTo(cityMap).bindTooltip(text);
  L.marker(here,{icon:L.divIcon({className:'sitePin',html:'<span style="background:'+tone+'">'+esc(z.code)+'</span>',iconSize:[48,30]})}).addTo(cityMap).bindPopup(text);
 }
 cityMap.fitBounds(bounds,{padding:[26,26],maxZoom:16});
 $('#heat35').onclick=()=>{showHeat35=!showHeat35;renderDesk();};
 $('#pinView').onchange=e=>{pinView=e.target.value;departmentView='';renderDesk()};
 $('#departmentView').onchange=e=>{departmentView=e.target.value;renderDesk();};
 $('#linkSite').onclick=()=>{
  openSheet('Link another project',`<form id="linkForm"><label>Private Project Manager link<input id="remoteProject" type="password" required autocomplete="off"></label><p>Use only links you manage. This tab forgets linked projects when you reload or sign out. A link gives full manager access.</p><p id="planError" role="alert"></p><button class="primary">Link project</button></form>`);
  $('#linkForm').onsubmit=async e=>{
   e.preventDefault();const f=e.target,key=$('#remoteProject').value.trim().split('#join=').at(-1).split('~')[0];
   if(!/^[a-f0-9]{32}\.admin\.[a-f0-9]{32}$/.test(key)||key===shared.key)return $('#planError').textContent='Use the manager link for a different project.';
   try{const p=await requestTeam({op:'summary'},key);if(!f.isConnected)return;
    portfolio.set(p.id,{key,data:p.summary,version:p.version,clock:p.clock});pinView=departmentView='';sheet.close();renderDesk();
   }catch{if(f.isConnected)$('#planError').textContent='Could not link this project. Check access.';}
  };
 };
 $('#reloadSites').onclick=()=>refreshSites(true);
 for(const b of node.parentNode.querySelectorAll('[data-unlink]'))b.onclick=()=>{portfolio.delete(b.dataset.unlink);renderDesk();};
 for(const b of node.parentNode.querySelectorAll('[data-switch]'))b.onclick=()=>window.open('/#join='+portfolio.get(b.dataset.switch).key,'_blank','noopener,noreferrer');
}
let refreshingSites=false;
async function refreshSites(manual){
 if(refreshingSites||document.hidden||deskState.tab!=='command'||sheet.open)return;
 refreshingSites=true;
 try{
  for(const o of portfolio.values()){
   try{const r=await requestTeam({op:'summary',version:o.version,clock:o.clock},o.key);if(!r.unchanged){o.data=r.summary;o.version=r.version;o.clock=r.clock;}o.error=false;}
   catch{o.error=true;}
  }
  if(deskState.tab==='command'&&!sheet.open){renderDesk();if(manual)notice('Checked linked projects.');}
 }finally{refreshingSites=false;}
}
setInterval(()=>{if(portfolio.size)refreshSites(false);},30000);
document.addEventListener('click',e=>{if(e.target.id==='criticalOnly'){onlyCritical=!onlyCritical;renderDesk();}});

