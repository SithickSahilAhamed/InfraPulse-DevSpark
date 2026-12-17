// Shared calendar arithmetic for the manager preview and the authoritative save.
// Index order is topological. Existing bookings and work already started are fixed.
export function planSequence(jobs,options={}){
 const day=86400000;
 const parse=date=>{
  const t=Date.parse(date);
  if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date)throw Error('Choose a valid start date.');
  return t;
 };
 const format=t=>{
  if(!Number.isFinite(t)||t>Date.parse('9999-12-31')||t<Date.parse('0001-01-01'))throw Error('The schedule extends outside the supported calendar.');
  return new Date(t).toISOString().slice(0,10);
 };
 const movable=j=>['Unscheduled','Scheduled'].includes(j.state);
 const auto=j=>movable(j)&&(!options.only||options.only.has(j.i))&&j.auto===true&&j.needs.length>0;
 const planned=jobs.map(j=>({...j}));
 const booked=planned.filter(j=>!auto(j)&&j.startDate&&j.endDate);
 for(const [i,j] of planned.entries()){
  if(!auto(j))continue;
  if(!j.needs.every(n=>Number.isInteger(n)&&n>=0&&n<i))throw Error('Select only earlier activities in this zone.');
  const duration=(parse(j.endDate)-parse(j.startDate))/day+1;
  if(duration<1)throw Error('Duration must be at least one day.');
  let start=options.keepLater?parse(j.startDate):-Infinity;
  for(const n of j.needs){
   const before=planned[n];
   if(!before.endDate)throw Error('Set dates for the required work first.');
   start=Math.max(start,parse(before.endDate)+day);
   if(options.field&&before.state==='Verified'&&before.history?.at(-1)?.decision){
    const approved=Date.parse(before.history.at(-1).decision)+19800000;
    if(Number.isFinite(approved))start=Math.max(start,(Math.floor(approved/day)+1)*day);
   }
  }
  if(options.field&&options.clock){
   const today=parse(options.clock.slice(0,10));
   start=Math.max(start,today+(options.clock.slice(11)>=j.end?day:0));
  }
  // Reserve the first continuous run of free calendar days, also for parallel branches.
  for(const other of booked.slice().sort((a,b)=>a.startDate.localeCompare(b.startDate))){
   if(parse(other.startDate)>start+(duration-1)*day)break;
   if(parse(other.endDate)>=start)start=parse(other.endDate)+day;
  }
  j.startDate=format(start);j.endDate=format(start+(duration-1)*day);
  booked.push(j);
 }
 return planned;
}
