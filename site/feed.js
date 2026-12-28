let dataset,activeDay,previousUpdate=0
const sourceLabel=document.querySelector('#source')
function buildDay(data,day){
 const stations={},list=[],network=[[],[],[]],edges=new Set()
 for(const [id,days,path] of data.records){
  for(const d of days){
   const base=data.midnight/1000+d*86400
   const start=base+path[0][2],finish=base+path.at(-1)[1]
   if(start>=day+86400||finish<=day||finish<=start)continue
   const k=/^[GD]/i.test(id)?0:/^C/i.test(id)?1:2
   const names=path.map(([sid])=>{
    const [name,lon,lat]=data.stations[sid]
    stations[name]=[(lon-116)*27+548,(40-lat)*34+170]
    return name
   })
   let km=0
   const legs=path.slice(1).map(([sid,arrival],j)=>{
    const [,lon,lat]=data.stations[path[j][0]],[,lon2,lat2]=data.stations[sid]
    const length=111.2*Math.hypot(lat2-lat,(lon2-lon)*Math.cos((lat+lat2)*Math.PI/360))
    const duration=Math.max(1,arrival-path[j][2]),ramp=Math.min(120,duration/3)
    const leg={j,start:base+path[j][2],duration,ramp,v:length/(duration-ramp),d:length,total:km}
    km+=length
    const edge=[names[j],names[j+1]],key=k+edge.slice().sort().join('|')
    if(!edges.has(key)){network[k].push(edge);edges.add(key)}
    return leg
   })
   if(km>0)list.push({id:String(id).toUpperCase(),path:names,legs,start,finish,km,k,delay:false})
  }
 }
 if(!list.length)return false
 chosen=null;detail.hidden=true;results.innerHTML=''
 Object.keys(cities).forEach(n=>delete cities[n]);Object.assign(cities,stations)
 trains.length=0;for(const train of list)trains.push(train)
 routes=network;activeDay=day
 num.textContent=list.length;document.querySelector('#num + small').textContent='当日含跨天'
 document.querySelector('#stations').textContent=Object.keys(stations).length
 late.textContent='—';document.querySelector('#late + small').textContent='无晚点数据'
 delay.hidden=true
 filters.forEach((b,i)=>{b.lastChild.textContent=' '+codes[i]+' '+list.filter(t=>t.id[0]===codes[i]).length})
 sourceLabel.textContent='计划时刻表 · '+new Date(day*1000).toISOString().slice(0,10)+' · 位置及速度为估算'
 document.querySelector('h1').textContent='铁路运行推演'
 document.querySelector('header i').innerHTML='● 计划推演<small>站间示意 · 非实况</small>'
 return true
}
async function updateFeed(){
 try{
  const response=await fetch('./data.json',{cache:'no-cache'})
  if(!response.ok)throw Error()
  const data=await response.json()
  const day=Math.floor((Date.now()+28800000)/86400000)*86400
  if(!buildDay(data,day))throw Error()
  dataset=data
 }catch(e){
  sourceLabel.textContent=dataset?'更新未成功 · 保留上次计划数据':'离线演示 · 未载入有效时刻表'
 }
 previousUpdate=Date.now()
}
function checkDay(){
 const day=Math.floor((Date.now()+28800000)/86400000)*86400
 if(dataset&&activeDay!==day&&!buildDay(dataset,day)){
  sourceLabel.textContent='时刻表已过期 · 暂无当日数据'
  chosen=null;detail.hidden=true;trains.length=0;num.textContent=0
 }
 if(Date.now()-previousUpdate>3600000)updateFeed()
}
if(location.protocol.startsWith('http')){
 updateFeed()
 setInterval(checkDay,30000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay()})
}
