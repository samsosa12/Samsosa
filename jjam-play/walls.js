// Shared artwork is rendered separately. Only local strokes enter undo, erase or flood fill.
let wallState=null,inkVersion=0
// 21 · spray publish rate guard (bursts during undo/erase are throttled)
let wallGuard4={last:0,times:[]}
// Legacy privacy belongs to individual marks, not to future strokes in that district.
const sharedMarks=new WeakSet()
const inkTimes=new WeakMap()
let strokeTime=0,paintLoading=false,paintLoadId=0
function tagMark(d){sharedMarks.add(d);inkTimes.set(d,strokeTime)}
function orderInk(mesh,d){
 mesh.renderOrder=inkTimes.get(d)??(typeof d[9]==='number'?d[9]:0)
 mesh.material.transparent=true;mesh.material.depthWrite=false
}
let inkDB
async function inkStore(k,data){
 inkDB??=new Promise((resolve,reject)=>{
 const req=indexedDB.open('jam-wall-cache',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('art')
 req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
 })
 const db=await inkDB
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('art',data===undefined?'readonly':'readwrite'),table=tx.objectStore('art')
 const page=i=>k+':page82:'+i
 // A reader sees either all pages of the old version or all pages of the new one.
 let result
 tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error)
 try{
 if(data===undefined){
 const r=table.get(k)
 r.onsuccess=()=>{
 result=r.result
 if(result?.parts82==null)return
 const blocks=result.blocks=[]
 for(let i=0;i<result.parts82;i++){
 const part=table.get(page(i))
 part.onsuccess=()=>{if(typeof part.result!=='string')tx.abort();else blocks[i]=part.result}
 }
 }
 }else if(data.parts82!=null){
 const {first,prev,items,...manifest}=data
 for(let i=0;i<items.length;i++)table.put(items[i],page(first+i))
 for(let i=manifest.parts82;i<prev;i++)table.delete(page(i))
 table.put(manifest,k)
 }else table.put(data,k)
 }catch(err){tx.abort();reject(err)}
 })
}
let durable82=null,saveId82=0
const localSize82=256
function encodeLocal82(start,end){
 const faces=new Map(),dots=[]
 for(let i=start;i<end;i++){
 const d=paint48[i]
 if(!faces.has(d[9]))faces.set(d[9],faces.size)
 const a=d.slice();a[9]=[faces.get(d[9]),inkTimes.get(d)||0,sharedMarks.has(d)?1:0];dots.push(a)
 }
 return {dots,faces:[...faces.keys()]}
}
function decodeLocal82(v){
 return (v.dots||[]).map(d=>{
 const [face,time,shared]=d[9];d[9]=v.faces[face];inkTimes.set(d,time);if(shared)sharedMarks.add(d);return d
 })
}
function storeMarks(start=0){
 const k=sprayKey(),stamp=Date.now(),saved=wallState?.saved,id=++saveId82
 function fallback(){
 if(id!==saveId82||k!==sprayKey())return
 try{localStorage[k]=JSON.stringify({...encodeLocal82(0,paint48.length),saved,stamp})}
 catch{toast(tr('기기 저장 실패 · 서버 공유 상태 확인','Device save failed · check sharing'))}
 }
 if(!window.indexedDB)return fallback()
 if(!window.indexedDB.open)return inkStore(k,{...encodeLocal82(0,paint48.length),saved,stamp}).catch(fallback)
 // Any uncommitted prefix is included again if a second stroke finishes during a write.
 const base=durable82?.key===k?durable82:(durable82={key:k,limit:0,max:0})
 const first=Math.floor(Math.min(start,base.limit)/localSize82),count=Math.ceil(paint48.length/localSize82)
 const end=paint48.length,items=[]
 base.limit=first*localSize82
 for(let i=first;i<count;i++)items.push(JSON.stringify(encodeLocal82(i*localSize82,Math.min(end,(i+1)*localSize82))))
 const prev=base.max;base.max=Math.max(prev,count)
 return inkStore(k,{parts82:count,first,prev,items,saved,stamp}).then(()=>{
 if(id!==saveId82||durable82!==base)return
 base.limit=end;base.max=count
 if(localStorage[k])localStorage.removeItem(k)
 }).catch(fallback)
}
function loadMarks(){
 flushLocal83(true)
 const k=sprayKey(),token=++paintLoadId
 const load=v=>{
 if(token!==paintLoadId||sprayKey()!==k)return
 paintLoading=false
 durable82=null
 if(v?.blocks){
 const dots=[]
 for(const block of v.blocks)dots.push(...decodeLocal82(JSON.parse(block)))
 paint48=dots
 durable82={key:k,limit:dots.length,max:v.parts82}
 }else paint48=Array.isArray(v)?v:decodeLocal82(v||{})
 rebuildDots();startWalls(v?.saved,v==null)
 }
 const fallback=()=>{try{load(JSON.parse(localStorage[k]||'null'))}catch{load(null)}}
 if(!window.indexedDB)return fallback()
 paintLoading=true;wallState=null;paint48=[];clearGuests();rebuildDots()
 const legacy=slot+'sprayDots48'
 const backup=localStorage[legacy]
 if(backup)inkStore(legacy,backup).then(()=>{if(localStorage[legacy]===backup)localStorage.removeItem(legacy);if(token===paintLoadId&&wallState)saveWallFlags()}).catch(()=>{})
 inkStore(k).then(v=>{
 if(!v)return fallback()
 if(localStorage[k]){try{if(JSON.parse(localStorage[k]).stamp>v.stamp)return fallback()}catch{}}
 load(v)
 }).catch(fallback)
}
function yieldInk82(){
 if(globalThis.scheduler?.yield)return globalThis.scheduler.yield()
 return new Promise(resolve=>setTimeout(resolve,0))
}
async function wallPages(dots,seed=[]){
 const pages=[],signatures=[]
 let page=[],size=0,colors=new Set(),last=performance.now()
 function finish(){
 pages.push(page);signatures.push(JSON.stringify(page))
 page=[];colors.clear();size=0
 }
 function append(mark){
 const n=JSON.stringify(mark).length+1
 if(page.length>=480||size+n>54000||colors.size>=96)finish()
 colors.add(mark[1]+(mark[11]||0));size+=n;page.push(mark)
 }
 for(const d of seed)append(d)
 let at=0
 for(const d of dots){
 if(++at%128===0&&typeof Window!=='undefined'&&!document.hidden&&performance.now()-last>3){
 await yieldInk82();last=performance.now()
 }
 const runs=d[10]?.[1]
 for(let i=0;i<(runs?.length||1);i+=6000){
 const mark=d.slice();mark[9]=inkTimes.get(d)||0
 if(runs)mark[10]=[d[10][0],runs.slice(i,i+6000)]
 append(mark)
 }
 }
 finish()
 return {pages,signatures}
}
function publicMark(d){return sharedMarks.has(d)||!wallState.saved.private.includes(d[0])}
function wallStatus(){
 if(!wallsReady())return tr('기기 저장','Local only')
 const w=wallState
 const label=w.retry>Date.now()?tr('저장 재시도 중','Retrying upload'):w.saved.pending.includes(place)?(w.writing?tr('공유 중…','Sending…'):tr('공유 대기','Queued')):w.readFailed?tr('연결 확인 중','Reconnecting'):w.synced===place?tr('✓ 공유 완료','Shared'):tr('5초 단위 공유','5s sharing')
 return oldWall()?label+tr(' · 이전 그림 공개',' · Share earlier art'):label
}
const guestArt=new Map()
function clearInkGroup(group){
 for(const mesh of group.values()){detach83(mesh);mesh.removeFromParent();mesh.dispose();mesh.material.dispose()}
 group.clear()
}
const warmArt=new Map()
let warmCost=0
function parkInk(id,layer){
 for(const m of layer.meshes.values()){detach83(m);m.removeFromParent()}
 warmArt.set(id,layer);guestArt.delete(id);warmCost+=layer.cost
 while(warmCost>90000||warmArt.size>1024){
 const [key,old]=warmArt.entries().next().value
 warmCost-=old.cost;clearInkGroup(old.meshes);warmArt.delete(key)
 }
}
function recallInk(district,x,z){
 const root=continent.parts.get(district)?.root
 if(!root)return
 for(const [id,l] of warmArt){
 if(l.district!==district||l.maxX<x-24||l.minX>x+24||l.maxZ<z-24||l.minZ>z+24)continue
 warmArt.delete(id);warmCost-=l.cost;guestArt.set(id,l)
 for(const m of l.meshes.values()){m.visible=!blocked83(l.author,1);root.add(m)}inkChanged83()
 }
}
function expandInk(value){
 if(Array.isArray(value))return value
 const out=[]
 for(const [a,xyz] of value.groups)for(let j=0;j<xyz.length;j+=3)out.push([...a.slice(0,3),xyz[j],xyz[j+1],xyz[j+2],...a.slice(3)])
 return out
}
function parkGuests97(){
 for(const [id,l] of guestArt)parkInk(id,l)
}
function clearGuests(){
 for(const l of warmArt.values())clearInkGroup(l.meshes)
 warmArt.clear();warmCost=0
 for(const layer of guestArt.values())clearInkGroup(layer.meshes)
 guestArt.clear()
}
function startWalls(backup,missing=false){
 clearGuests()
 wallState=null
 if(!key||!live)return
 const prefix=sprayKey()+':network'
 let saved
 try{saved=JSON.parse(localStorage[prefix])}catch{}
 // Missing cache must never turn pending uploads into deletes.
 // Keep the previous server pages visible via a fresh local layer.
 if(missing&&saved?.device)saved=null
 if(!saved&&backup)saved=backup
 if(!saved)saved={device:newId(),private:[...new Set(paint48.map(d=>d[0]))],pending:[]}
 wallState={prefix,saved,key,district:-1,next:0,seq:0,writing:false,reading:false}
 // Marks are immutable. Keep references to the last acknowledged local snapshot
 // until that district is edited. Unacknowledged drafts must always be retried.
 wallState.baseline=paint48.filter(d=>publicMark(d)&&!saved.pending.includes(d[0]))
 wallState.unknown=new Set(saved.pending)
 wallState.due=new Map()
 wallState.changes=new Map()
 saveWallFlags()
 wallTick()
}
function saveWallFlags(){try{localStorage[wallState.prefix]=JSON.stringify(wallState.saved)}catch{}}
function wallsReady(){return wallState&&live&&key===wallState.key&&wallState.prefix===sprayKey()+':network'&&!switched&&!leaving}
function oldWall(){return wallsReady()&&wallState.saved.private.includes(place)}
async function publishOld(){
 if(!oldWall()||!await ask97(tr('이 지역에 그린 기존 그림을 모두 공개할까?','Share all your existing marks in this district?')))return
 wallState.saved.private=wallState.saved.private.filter(i=>i!==place)
 queueWall(place)
}
const wallInterval=5000
function queueWall(city,start=0){
 if(!wallsReady())return
 const w=wallState
 for(const [zone,tail] of w.tails82||[])if(start<tail.end)w.tails82.delete(zone)
 if(!w.saved.pending.includes(city)){
 w.saved.pending.push(city)
 w.due.set(city,Date.now()+wallInterval)
 saveWallFlags()
 }
 w.changes.set(city,++w.seq)
 scheduleWall(w)
}
function scheduleWall(w){
 if(w!==wallState||w.writing||!w.saved.pending.length)return
 clearTimeout(w.timer)
 const at=Math.max(w.retry||0,w.due.get(w.saved.pending[0])||0)
 w.timer=setTimeout(()=>{if(w===wallState)writeWall()},Math.max(0,at-Date.now()))
}
function flushWalls(){
 flushLocal83(true)
 if(!wallsReady())return
 const w=wallState
 clearTimeout(w.timer)
 for(const city of w.saved.pending)w.due.set(city,0)
 w.retry=0
 return writeWall()
}
function leaveWall(){
 if(spray48)spray48.quit()
 else flushWalls()
}
function suspendWall(){
 spray48?.finishStroke?.()
 flushWalls()
}
window.addEventListener('pagehide',suspendWall)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendWall()})
window.addEventListener('online',()=>flushWalls())
async function writeWall(){
 if(!wallsReady()||spray48?.drawing)return
 const w=wallState,city=w.saved.pending[0],seq=w.changes.get(city)
 if(w.writing||city==null||Date.now()<w.retry||Date.now()<w.due.get(city))return
 const rateNow=Date.now();wallGuard4.times=wallGuard4.times.filter(t=>rateNow-t<10000)
 if(rateNow-wallGuard4.last<900||wallGuard4.times.length>=6){w.retry=rateNow+1200;return}
 wallGuard4.last=rateNow;wallGuard4.times.push(rateNow)
 w.writing=true
 let changed=false
 try{
 // Snapshot completed strokes only. Appending reopens just the final server page.
 const tails=w.tails82??=new Map(),tail=tails.get(city)
 const version83=w.seq,end=paint48.length,offset=tail?.page||0
 const dotsNow=paint48.slice(tail?.end||0,end).filter(d=>d[0]===city&&publicMark(d))
 const cache=(w.pages??=new Map())
 if(!cache.has(city)){
 const before=w.baseline.filter(d=>d[0]===city)
 cache.set(city,w.unknown.has(city)?[]:(await wallPages(before)).signatures)
 w.baseline=w.baseline.filter(d=>d[0]!==city)
 }
 const prior=cache.get(city),{pages,signatures}=await wallPages(dotsNow,tail?.dots)
 for(let i=0;i<pages.length;i++){
 if(!wallsReady()||w!==wallState||w.changes.get(city)!==seq)return
 const page=offset+i,dots=pages[i],sig=signatures[i],last=i===pages.length-1
 if(prior[page]===sig&&(!last||prior.length===page+1))continue
 // A lost receipt may still have committed. Never skip that page on retry.
 prior[page]=null
 const result=await api('inkWrite2',{district:city,device:w.saved.device,dots,page,last})
 if(!result?.ok)throw Error('No receipt')
 prior[page]=sig;changed=true
 }
 prior.length=offset+pages.length
 if(w!==wallState)return
 if(w.changes.get(city)===seq){
 if(w.seq===version83)tails.set(city,{end,page:prior.length-1,dots:pages.at(-1)})
 w.saved.pending.shift();w.synced=city;w.due.delete(city);w.unknown.delete(city)
 }
 w.retry=0;w.failures=0;w.warned=false;saveWallFlags()
 }catch(e){
 w.failures=(w.failures||0)+1
 w.retry=Date.now()+Math.min(60000,3000*2**Math.min(5,w.failures-1))
 if(!w.warned)toast(tr('공유 재시도 중','Retrying sharing'))
 w.warned=true
 }finally{
 w.writing=false
 if(changed)inkVersion++
 if(!spray48?.drawing)scheduleWall(w)
 }
}
async function wallTick(){
 if(!wallsReady()||document.hidden||spray48?.drawing)return
 const w=wallState
 if(!w.writing&&w.saved.pending.length)writeWall()
 if(w.district!==place){parkGuests97();w.district=place;w.next=0;w.scan=null;w.anchor=null}
 if(!(area84()||place===14||onLand(place))||!continent)return

 // The server covers +/-24m. Keep an 8m margin and a stable center for
 // every page, even when the player crosses a former cell boundary.
 if(!w.scan&&(!w.anchor||Math.max(Math.abs(w.anchor.x-px),Math.abs(w.anchor.z-pz))>=16)){
 w.next=0;w.anchor={x:px,z:pz};recallInk(place,px,pz)
 }
 if(w.reading||Date.now()<w.next)return
 const district=place
 w.reading=true;w.next=Date.now()+(peers.size?8000:15000)
 try{
 const scan=w.scan??={...w.anchor,after:'',seen:new Set(),known:[...guestArt.keys()].sort(),pos:0}
 const {x,z}=scan
 const {revisions,layers,next}=await api('inkRead2',{compact:true,district,device:w.saved.device,x,z,after:scan.after,known:scan.known.slice(scan.pos,scan.pos+128)})
 // Keep the response instead of downloading it repeatedly while a pen is down.
 if(typeof Window!=='undefined')while(spray48?.drawing&&w===wallState&&w.scan===scan&&!document.hidden)await new Promise(resolve=>setTimeout(resolve,90))
 if(spray48?.drawing){w.next=0;return}
 if(scan!==w.scan)return
 if(w!==wallState||place!==district||w.district!==district||!continent)return

 let lastSlice=performance.now()
 for(const [id,encoded,author,artist] of layers){
 if(typeof Window!=='undefined'&&performance.now()-lastSlice>3){
 await yieldInk82()
 if(w!==wallState||scan!==w.scan||place!==district||w.district!==district||!continent)return
 if(spray48?.drawing){w.next=0;return}
 lastSlice=performance.now()
 }
 if(guestArt.has(id))continue
 if(warmArt.has(id)){
 const cached=warmArt.get(id)
 warmArt.delete(id);warmCost-=cached.cost;guestArt.set(id,cached)
 for(const m of cached.meshes.values()){m.visible=!blocked83(cached.author,1);continent.parts.get(district).root.add(m)}
 inkChanged83();continue
 }
 const dots=expandInk(encoded)
 const meshes=new Map(),sizes=new Map()
 for(const d of dots){const k=dotKey(d);sizes.set(k,(sizes.get(k)||0)+1)}
 try{for(const d of dots)showDot(d,meshes,sizes.get(dotKey(d)))}catch(err){clearInkGroup(meshes);throw err}
 for(const m of meshes.values())m.frustumCulled=true
 if(blocked83(author,1))for(const m of meshes.values())m.visible=false
 const layer={author,artist,meshes,district,minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity,cost:0}
 for(const m of meshes.values())layer.cost+=m.count+24
 for(const d of dots){
 const pad=d[2]||10
 layer.minX=Math.min(layer.minX,d[3]-pad);layer.maxX=Math.max(layer.maxX,d[3]+pad)
 layer.minZ=Math.min(layer.minZ,d[5]-pad);layer.maxZ=Math.max(layer.maxZ,d[5]+pad)
 }
 guestArt.set(id,layer)
 }
 for(const id of revisions)scan.seen.add(id)
 if(next){
 scan.after=next
 while(scan.pos<scan.known.length&&scan.known[scan.pos]<=next)scan.pos++
 w.next=0;setTimeout(()=>{if(w===wallState&&scan===w.scan)wallTick()});return
 }
 w.scan=null
 if([...scan.seen].every(r=>guestArt.has(r))){
 for(const [id,l] of guestArt)if(!scan.seen.has(id)){
 if(l.maxX<x-24||l.minX>x+24||l.maxZ<z-24||l.minZ>z+24)parkInk(id,l)
 else{clearInkGroup(l.meshes);guestArt.delete(id)}
 }
 }
 w.readFailed=false
 if([...scan.seen].some(r=>!guestArt.has(r)))w.next=0
 if(Math.max(Math.abs(x-px),Math.abs(z-pz))>=16)setTimeout(()=>{if(w===wallState)wallTick()})
 }catch{w.readFailed=true;w.next=Date.now()+2500}finally{w.reading=false}
}
setInterval(wallTick,500)
// Only send the revision of completed uploads. Peers fetch saved pages.
function inkPacket(){
 if(wallsReady()&&(area84()||place===14||onLand(place)))return [place,inkVersion,[]]
}
function watchInk(id,packet){
 if(!wallsReady()||!Array.isArray(packet)||packet[0]!==place)return
 const w=wallState,versions=w.versions??=new Map()
 if(versions.get(id)!==packet[1])w.next=0
 versions.set(id,packet[1])
}
// The hand model has its own short lens so a nearby wall cannot cut the nozzle off.
let handView=null
function canState(){
 if(!spray48||!(area84()||place===14||onLand(place)))return null
 return [me.canSkin||0,spray48.firing?1:0,spray48.ink,pitch]
}
function safeCan(s){
 return Array.isArray(s)&&s.length===4&&Number.isInteger(s[0])&&s[0]>=0&&s[0]<canSkins.length&&typeof s[2]==='string'&&/^#[0-9a-f]{6}$/i.test(s[2])&&Number.isFinite(s[3])?s:null
}
function sprayProp(parent,index){
 const can=paintCan(parent,index),dust=group(can,0,.245,.045)
 const dye=new T.MeshBasicMaterial({color:0xffffff})
 for(let i=0;i<18;i++){
 const p=new T.Mesh(orb,dye)
 dust.add(p)
 }
 return {can,dust,dye,index}
}
function sprayCloud(prop,s,t,first=false){
 const {dust,dye}=prop
 dust.visible=!!s[1]
 if(!dust.visible)return
 dye.color.set(s[2])
 dust.children.forEach((p,i)=>{
 const f=(i/18+t*2.7)%1,a=i*2.4,r=f*(.015+(i%5)*.014)
 p.position.set(Math.cos(a)*r+(first?.19*f:0),Math.sin(a)*r+(first?.07*f:0),f*.52)
 p.scale.setScalar(.009*(1-.82*f))
 })
}
function wearCan(model,s,t){
 let prop=model.paintProp
 if(!s){
 if(prop){prop.can.visible=false;model.arms[1].arm.rotation.y=0}
 return
 }
 const {arm,elbow}=model.arms[1]
 if(!prop||prop.index!==s[0]){
 if(prop){prop.can.removeFromParent();prop.dye.dispose()}
 prop=model.paintProp=sprayProp(elbow,s[0])
 }
 const aiming=!!s[1],tilt=clamp(s[3],-.8,1)
 arm.rotation.x=aiming?-1.28+tilt+.045*Math.sin(t*12):-.32+.04*Math.sin(t*3)
 arm.rotation.y=aiming?-.36:-.08
 elbow.rotation.x=aiming?-.42:-1.05
 const can=prop.can
 can.visible=true;can.position.set(0,-.42,.012)
 can.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert()
 can.rotateX(aiming?tilt+.32:.12)
 model.face.rotation.x=tilt*.58
 sprayCloud(prop,s,t)
}
function renderHand(s,t){
 if(!s||inspection||!spray48||!ren.clearDepth)return
 const sig=[s[0],me.skin,me.shirt].join(':')
 if(handView?.sig!==sig){
 handView?.prop.dye.dispose()
 const world=new T.Scene(),lens=new T.PerspectiveCamera(52,1,.02,4)
 world.add(new T.HemisphereLight(0xfff4ea,0x878aa9,1.65))
 const light=new T.DirectionalLight(0xffffff,1.3);light.position.set(-2,3,4);world.add(light)
 const pivot=group(world),prop=sprayProp(pivot,s[0]),sk=skin[me.skin]||skin[0]
 prop.can.rotation.y=Math.PI+.39
 ball(pivot,.092,-.065,.015,.071,.133,.098,sk)
 link(pivot,[.119,-.13,.04],[.255,-.43,.21],.095,clothing[me.shirt]||dark)
 for(let i=0;i<3;i++)ball(pivot,.01,-.025-.048*i,.087,.079,.026,.032,sk)
 const finger=group(pivot)
 link(finger,[.105,.026,.025],[.094,.232,.025],.029,sk)
 link(finger,[.094,.232,.025],[.003,.29,0],.028,sk)
 handView={world,lens,pivot,prop,finger,sig}
 }
 const {world,lens,pivot,prop,finger}=handView
 lens.aspect=cam.aspect;lens.updateProjectionMatrix()
 const reach=Math.min(1,lens.aspect/.83)
 pivot.scale.setScalar(.64*reach)
 pivot.position.set(Math.min(.39,lens.aspect*.245),-.239+(s[1]?.036:0)+.005*Math.sin(t*3),-.91)
 pivot.rotation.set(-.13,.04,.18+(s[1]?.035*Math.sin(13*t):0));if(shaking83){pivot.position.y+=.075*Math.sin(t*23);pivot.rotation.z+=.39*Math.cos(t*23)}
 finger.position.y=s[1]?-.022:0
 sprayCloud(prop,s,t,true)
 ren.autoClear=false
 try{ren.clearDepth();ren.render(world,lens)}finally{ren.autoClear=true}
}
