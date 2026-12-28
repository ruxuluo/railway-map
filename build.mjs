import fs from 'node:fs'
import readline from 'node:readline'
const root=process.argv[2]||'feed'
async function rows(name,fn,optional=false){
 const file=root+'/'+name+'.txt'
 if(optional&&!fs.existsSync(file))return
 let keys
 for await(const line of readline.createInterface({input:fs.createReadStream(file),crlfDelay:Infinity})){
  if(!line.trim())continue
  const values=line.replace(/^\uFEFF/,'').split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(s=>s.replace(/^"|"$/g,'').replaceAll('""','"'))
  if(!keys){keys=values;continue}
  fn(Object.fromEntries(keys.map((k,i)=>[k,values[i]])))
 }
}
const now=new Date(Date.now()+28800000),midnight=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())
const dates=Array.from({length:7},(_,i)=>new Date(midnight+(i-4)*86400000))
const day=d=>d.toISOString().slice(0,10).replaceAll('-','')
const services=dates.map(()=>new Set())
await rows('calendar',r=>dates.forEach((d,i)=>{
 if(day(d)>=r.start_date&&day(d)<=r.end_date&&r['sunday monday tuesday wednesday thursday friday saturday'.split(' ')[d.getUTCDay()]]==='1')services[i].add(r.service_id)
}),true)
await rows('calendar_dates',r=>dates.forEach((d,i)=>{
 if(day(d)===r.date)services[i][r.exception_type==='1'?'add':'delete'](r.service_id)
}),true)
const stations=new Map(),routes=new Map(),trips=new Map()
await rows('stops',r=>{if(+r.stop_lat&&+r.stop_lon)stations.set(r.stop_id,[r.stop_name,+r.stop_lon,+r.stop_lat])})
await rows('routes',r=>routes.set(r.route_id,r.route_short_name||r.route_long_name))
await rows('trips',r=>{
 const days=dates.flatMap((d,i)=>services[i].has(r.service_id)?[i-4]:[])
 if(days.length)trips.set(r.trip_id,[r.trip_short_name||routes.get(r.route_id)||r.trip_id,days,[]])
})
const sec=s=>s?s.split(':').reduce((a,b)=>a*60+Number(b),0):NaN
await rows('stop_times',r=>{
 const t=trips.get(r.trip_id),a=sec(r.arrival_time||r.departure_time),b=sec(r.departure_time||r.arrival_time)
 if(t&&stations.has(r.stop_id)&&Number.isFinite(a+b))t[2].push([r.stop_id,a,b,+r.stop_sequence])
})
const records=[...trips.values()].filter(([,days,p])=>{
 p.sort((a,b)=>a[3]-b[3])
 return p.length>1&&p.every((s,i)=>s[2]>=s[1]&&(!i||s[1]>=p[i-1][2]))
})
if(!records.some(t=>t[1].includes(0)))throw Error('No current services; retaining previous deployment')
fs.writeFileSync(process.argv[3]||'site/data.json',JSON.stringify({midnight,stations:Object.fromEntries(stations),records}))
