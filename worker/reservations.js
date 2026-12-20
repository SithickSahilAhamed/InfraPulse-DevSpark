// Only newly booked, moved, reopened or started work needs a new lock.
// Dates are inclusive. Daily shift ends are exclusive. A PIN is not a boundary.
export function reservations(p,previous){
 if(p.rehearsal)return [];
 const locks=[];
 for(const z of p.zones){
  const old=previous?.zones.find(v=>v.code===z.code);
  for(const j of z.jobs){
   if(['Unscheduled','Verified'].includes(j.state))continue;
   const last=old?.jobs.find(v=>v.uid===j.uid);
   if(last&&!['Verified','Unscheduled'].includes(last.state)&&
     !(j.state==='Active'&&last.state!=='Active')&&
     ['lat','lon','radius'].every(k=>z[k]===old[k])&&
     ['startDate','endDate','start','end'].every(k=>j[k]===last[k]))continue;
   locks.push([z.lat,z.lon,z.radius,j.startDate,j.endDate,j.start,j.end,['Active','Rework','In review'].includes(j.state)]);
  }
 }
 return locks;
}
// The predicate and write share one SQLite statement, including when two
// independent project versions race. Never expose another team's identity.
export const lockGuard=` AND NOT EXISTS (
 SELECT 1 FROM ip_team other, json_each(other.data,'$.zones') z,
 json_each(z.value,'$.jobs') job, json_each(?) candidate
 WHERE other.id<>ip_team.id AND json_extract(other.data,'$.rehearsal')=0
 AND job.value->>'state' NOT IN ('Unscheduled','Verified')
 AND ((candidate.value->>7=1 AND job.value->>'state' IN ('Active','Rework','In review'))
 OR (job.value->>'startDate'<=candidate.value->>4 AND job.value->>'endDate'>=candidate.value->>3
 AND job.value->>'start'<candidate.value->>6 AND job.value->>'end'>candidate.value->>5))
 AND (1 - cos(radians((z.value->>'lat')-(candidate.value->>0))) +
 cos(radians(z.value->>'lat'))*cos(radians(candidate.value->>0))*
 (1-cos(radians((z.value->>'lon')-(candidate.value->>1)))))
 < 1-cos(((z.value->>'radius')+(candidate.value->>2))/6371000.0)
)`;
