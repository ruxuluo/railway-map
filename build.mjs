import fs from 'node:fs'
import readline from 'node:readline'
const root=process.argv[2]||'feed'
async function rows(name,fn,optional=false,folder=root){
 const file=folder+'/'+name+'.txt'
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
 if(days.length)trips.set(r.trip_id,[r.trip_short_name||routes.get(r.route_id)||r.trip_id,days,[],r.shape_id])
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

// Supplement the cross-border Nanning–Gia Lam service absent from the domestic GTFS feed.
// Chinese train numbers changed from T8701/T8702 to V3701/V3702 on 2026-11-25.
const stationName=id=>stations.get(id)?.[0]?.normalize('NFKC').replace(/站$/,'').trim()
function internationalStop(name,lon,lat){
 const existing=[...stations].find(([id])=>stationName(id)===name)
 if(existing)return existing[0]
 const id='intl:'+name
 stations.set(id,[name,lon,lat])
 return id
}
const intlStops=[
 internationalStop('南宁',108.320,22.817),
 internationalStop('崇左',107.354,22.414),
 internationalStop('凭祥',106.754,22.097),
 internationalStop('同登',106.695,21.913),
 internationalStop('北江',106.204,21.283),
 internationalStop('嘉林',105.877,21.053)
]
const intlDays=[-4,-3,-2,-1,0,1,2]
const secOf=(h,m)=>h*3600+m*60
const intlRecords=[
 ['V3701',intlDays,[
  [intlStops[0],secOf(18,5),secOf(18,5),-1],
  [intlStops[1],secOf(20,15),secOf(20,21),-1],
  [intlStops[2],secOf(22,18),secOf(23,41),-1],
  [intlStops[3],secOf(24,22),secOf(26,55),-1],
  [intlStops[4],secOf(29,33),secOf(29,36),-1],
  [intlStops[5],secOf(30,30),secOf(30,30),-1]
 ]],
 ['V3702',intlDays,[
  [intlStops[5],secOf(22,20),secOf(22,20),-1],
  [intlStops[4],secOf(23,11),secOf(23,14),-1],
  [intlStops[3],secOf(25,55),secOf(27,50),-1],
  [intlStops[2],secOf(28,31),secOf(30,5),-1],
  [intlStops[1],secOf(31,56),secOf(32,1),-1],
  [intlStops[0],secOf(34,6),secOf(34,6),-1]
 ]]
]
const weekdayOffsets=wd=>intlDays.filter(offset=>new Date(midnight+offset*86400000).getUTCDay()===wd)
const bj=secOf
const beijingIntl=internationalStop('北京',116.427,39.904)
const jiningIntl=internationalStop('集宁南',113.115,40.993)
const erenhotIntl=internationalStop('二连',111.979,43.653)
const zamynIntl=internationalStop('扎门乌德',111.9,43.72)
const ulaanbaatarIntl=internationalStop('乌兰巴托',106.883,47.907)
const irkutskIntl=internationalStop('伊尔库茨克',104.296,52.286)
const dandongIntl=internationalStop('丹东',124.356,40.0)
const sinuijuIntl=internationalStop('新义州',124.398,40.1)
const pyongyangIntl=internationalStop('平壤',125.754,39.039)
const kunmingSouthIntl=internationalStop('昆明南',102.727,25.018)
const vientianeIntl=internationalStop('万象',102.712,18.006)
intlRecords.push(
 ['V3',weekdayOffsets(3),[[beijingIntl,bj(7,27),bj(7,27),-1],[ulaanbaatarIntl,bj(38,35),bj(38,35),-1],[irkutskIntl,bj(62,55),bj(62,55),-1]]],
 ['V4',weekdayOffsets(6),[[irkutskIntl,bj(6,58),bj(6,58),-1],[ulaanbaatarIntl,bj(30,38),bj(30,38),-1],[beijingIntl,bj(62,35),bj(62,35),-1]]],
 ['V23',weekdayOffsets(2),[[beijingIntl,bj(7,27),bj(7,27),-1],[jiningIntl,bj(15,27),bj(15,43),-1],[erenhotIntl,bj(20,18),bj(24,59),-1],[zamynIntl,bj(25,25),bj(26,40),-1],[ulaanbaatarIntl,bj(38,35),bj(38,35),-1]]],
 ['V24',weekdayOffsets(4),[[ulaanbaatarIntl,bj(7,18),bj(7,18),-1],[zamynIntl,bj(18,50),bj(20,35),-1],[erenhotIntl,bj(21,0),bj(26,0),-1],[jiningIntl,bj(30,37),bj(30,55),-1],[beijingIntl,bj(38,35),bj(38,35),-1]]],
 ['K27',[1,3,4,6].flatMap(weekdayOffsets),[[beijingIntl,bj(17,26),bj(17,26),-1],[dandongIntl,bj(31,22),bj(34,0),-1],[sinuijuIntl,bj(35,40),bj(37,39),-1],[pyongyangIntl,bj(41,7),bj(41,7),-1]]],
 ['K28',[1,3,4,6].flatMap(weekdayOffsets),[[pyongyangIntl,bj(9,26),bj(9,26),-1],[sinuijuIntl,bj(14,2),bj(15,43),-1],[dandongIntl,bj(16,23),bj(18,31),-1],[beijingIntl,bj(32,40),bj(32,40),-1]]],
 ['D87',intlDays,[[kunmingSouthIntl,bj(8,8),bj(8,8),-1],[vientianeIntl,bj(17,44),bj(17,44),-1]]],
 ['D88',intlDays,[[vientianeIntl,bj(9,0),bj(9,0),-1],[kunmingSouthIntl,bj(18,34),bj(18,34),-1]]]
)
for(const [id,days,path] of intlRecords){
 const idx=records.findIndex(r=>r[0]===id)
 if(idx>=0){
  const oldPath=records[idx][2].map(([sid])=>stationName(sid))
  if(oldPath.includes('嘉林'))continue
  records.splice(idx,1)
 }
 records.push([id,days,path])
}
console.log('Supplemented China–Vietnam international trains:',intlRecords.map(r=>r[0]).join(', '))
if(!records.some(t=>t[1].includes(0)))throw Error('No current services; retaining previous deployment')
let folder=root
console.log('Current shapes header:',fs.readFileSync(root+'/shapes.txt','utf8').slice(0,160))
const historical=new Map()
if(!process.argv[2]&&fs.statSync(root+'/shapes.txt').size<300){
 const url='https://github.com/wensimehrp/chinese-railway-gtfs/releases/download/gtfs-20261117-101334/output_gtfs.zip'
 const {execFileSync}=await import('node:child_process')
 try{
  execFileSync('curl',['-fsSL','--max-time','90',url,'-o','older.zip'])
  execFileSync('unzip',['-jo','older.zip','*.txt','-d','older'])
  const ids=new Map(),old=new Map()
  await rows('stops',r=>ids.set(r.stop_id,r.stop_name),false,'older')
  await rows('trips',r=>old.set(r.trip_id,[r.shape_id,[]]),false,'older')
  await rows('stop_times',r=>old.get(r.trip_id)?.[1].push([+r.stop_sequence,ids.get(r.stop_id)]),false,'older')
  for(const [shape,p] of old.values()){
   if(!shape)continue
   const names=p.sort((a,b)=>a[0]-b[0]).map(e=>e[1])
   historical.set(JSON.stringify(names),shape)
  }
  folder='older'
  console.log('Historical station sequences',historical.size)
 }catch(e){console.log('Historical feed unavailable',e.message)}
}
const shapes=new Map()
await rows('shapes',r=>{
 const id=r.shape_id
 if(!shapes.has(id))shapes.set(id,[])
 shapes.get(id).push([+r.shape_pt_lon,+r.shape_pt_lat,+r.shape_pt_sequence])
},true,folder)
for(const points of shapes.values())points.sort((a,b)=>a[2]-b[2])
const coords=new Map([...stations].map(([id,[,x,y]])=>[id,[x,y]]))
const km=(a,b)=>111.2*Math.hypot((a[0]-b[0])*Math.cos((a[1]+b[1])*Math.PI/360),a[1]-b[1])
const tracks=[],seen=new Map(),paths=new Map()
let matched=0,total=0
for(const record of records){
 const [,days,p]=record,sid=folder===root?record[3]:historical.get(JSON.stringify(p.map(row=>stations.get(row[0])[0]))),shape=shapes.get(sid)
 record.length=3
 const key=JSON.stringify([sid,...p.map(s=>s[0])])
 let ids=paths.get(key)
 if(!ids){
  ids=[]
  let start=0
  const find=(pt,from)=>{
   let best=Infinity,index=-1
   for(let i=from;i<shape.length;i++){
    const diff=km(shape[i],pt)
    if(diff<best){best=diff;index=i}
    if(best<.04)break
   }
   return best<3?index:-1
  }
  for(let j=1;j<p.length;j++){
   const a=coords.get(p[j-1][0]),b=coords.get(p[j][0])
   let id=-1
   if(shape?.length){
    const lo=find(a,start),hi=lo<0?-1:find(b,lo+1)
    if(hi>lo){
     start=hi
     const pts=[a,...shape.slice(lo,hi+1),b],line=[]
     let length=0,prev=a
     for(let i=1;i<pts.length;i++){
      const point=pts[i],dist=km(prev,point)
      if(dist<.18&&i<pts.length-1)continue
      length+=dist;prev=point
      if(i<pts.length-1)line.push(Math.round(point[0]*10000),Math.round(point[1]*10000))
     }
     if(line.length>=4&&length>0&&length<km(a,b)*3+15){
      const str=JSON.stringify(line)
      if(!seen.has(str)){seen.set(str,tracks.length);tracks.push(line)}
      id=seen.get(str)
     }
    }
   }
   ids.push(id)
  }
  paths.set(key,ids)
 }
 for(let i=0;i<ids.length;i++){p[i][3]=ids[i];if(ids[i]>=0)matched++;total++}
 p.at(-1)[3]=-1
}
console.log('Rail geometry:',shapes.size,'shapes',tracks.length,'tracks',matched,'of',total,'legs')
const stationMap=Object.fromEntries(stations)
const dir=process.argv[3]?process.argv[3].replace(/[^/]+$/,''):'site/'
for(let d=0;d<=2;d++){
 const current=[]
 for(const [id,days,p] of records){
  const run=days.filter(i=>i*86400+p[0][2]<(d+1)*86400&&i*86400+p.at(-1)[1]>d*86400)
  if(run.length)current.push([id,run,p])
 }
 if(d===0){
  const groups={},examples={}
  for(const [name,run] of current){
   const key=name.trim().toUpperCase().match(/^[A-Z]/)?.[0]||'numeric'
   groups[key]=(groups[key]||0)+run.length
   if(!examples[key])examples[key]=[]
   if(examples[key].length<4)examples[key].push(name)
  }
  console.log('Daily trains',JSON.stringify(groups),'prefix samples',JSON.stringify(examples))
  console.log('Excluded records',trips.size-records.length)
 }
 if(current.length)fs.writeFileSync(dir+'day-'+(midnight+d*86400000)+'.json',JSON.stringify({midnight,stations:stationMap,records:current}))
}
fs.writeFileSync(dir+'tracks.json',JSON.stringify({midnight,tracks,archive:folder!==root}))
fs.writeFileSync(dir+'stations.json',JSON.stringify({midnight,stations:[...new Set([...stations.values()].map(row=>row[0]))]}))
fs.writeFileSync(dir+'version.json',JSON.stringify({midnight,version:Date.now(),builtAt:Date.now(),release:process.env.GTFS_RELEASE||''}))
fs.writeFileSync(process.argv[3]||'site/data.json',JSON.stringify({midnight,stations:Object.fromEntries(stations),records}))

if(!process.argv[2]){
 const land=[]
 for(const layer of ['land','lakes']){
  try{
   const file=await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_'+layer+'.geojson',{signal:AbortSignal.timeout(30000)})
   const geo=await file.json()
   const rings=[]
   for(const f of geo.features){
    const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates
    for(const [ring] of polys){
     if(!ring.some(([x,y])=>x>65&&x<146&&y>7&&y<60))continue
     const out=[]
     for(let [x,y] of ring){
      const a=Math.round(Math.min(150,Math.max(60,x))*1000),b=Math.round(Math.min(65,Math.max(5,y))*1000)
      if(out.at(-2)!==a||out.at(-1)!==b)out.push(a,b)
     }
     rings.push(out)
    }
   }
   land.push(rings)
   console.log('Geography',layer,rings.length)
  }catch(e){console.log('Geography unavailable',e.message);land.push([])}
 }
 fs.writeFileSync(dir+'land.json',JSON.stringify(land))
}