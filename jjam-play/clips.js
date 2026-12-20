// Beat coordinates stay on the notes so old projects, the mixer and WAV rendering share one timeline.
let clipFocus='',clipCursor=0,clipCopy=null,clipLane=null,clipDouble=null,recBlock=null
const clipScale=28
function blockId(l,start,end){
 l.regions??={}
 const id=(l.serial=(l.serial||0)+1)
 l.regions[id]=[start,end]
 return id
}
function clipBlocks(l,list){
 const groups=new Map()
 for(const e of list){
 const id=e[9]||'legacy'
 if(!groups.has(id))groups.set(id,[])
 groups.get(id).push(e)
 }
 return Array.from(groups,([id,events])=>{
 const bounds=l.regions?.[id]
 let start=512,end=0
 for(const v of events){start=Math.min(start,v[4]);end=Math.max(end,v[4]+v[5])}
 start=Math.max(0,Math.min(start,bounds?.[0]??Math.floor(start/4)*4))
 end=Math.min(512,Math.max(end,bounds?.[1]??Math.ceil(end/4)*4))
 return {start,end,id,events,list,l}
 }).sort((a,b)=>a.start-b.start)
}
function beginBlock(){recBlock=null}
function markRecorded(l,e){
 if(!recBlock)recBlock=blockId(l,barStart*4,barStart*4)
 e[9]=recBlock
 l.regions[recBlock][1]=Math.min(barEnd*4,Math.ceil((e[4]+.00001)/4)*4)
}
function closeBlock(l,end){
 if(!l||!recBlock)return
 const region=l.regions[recBlock]
 if(region)region[1]=Math.min(barEnd*4,Math.max(region[1],Math.round(end*4)/4))
 // Freeze held notes before key-up can extend a completed pass.
 for(const h of Object.values(activeNotes)){
 const v=h.ev
 if(v?.[9]!==recBlock||!l.a.includes(v)||kinds[v[0]]===7)continue
 v[5]=Math.max(.025,end-v[4])
 h.ev=v.slice()
 }
 for(const v of l.a)if(v[9]===recBlock)v[5]=Math.min(v[5],barEnd*4-v[4])
 recBlock=null
}
function noteSlice(v,start,end,audio){
 const lo=Math.max(v[4],start),hi=Math.min(v[4]+v[5],end)
 if(hi-lo<.00001)return
 const r=v.slice()
 if(audio||v[0]>=builtins){
 const w=(v[3]-v[2])/v[5]
 r[2]=v[2]+(lo-v[4])*w;r[3]=v[2]+(hi-v[4])*w
 }
 r[4]=lo;r[5]=hi-lo;return r
}
function cutBlock(b,at){
 if(at<=b.start+.001||at>=b.end-.001)return false
 const parts=[[b.start,at],[at,b.end]].map(([lo,hi])=>({lo,hi,a:b.events.map(v=>noteSlice(v,lo,hi,b.l.vocal)).filter(Boolean)}))
 if(parts.some(p=>!p.a.length))return false
 snapshot()
 const keep=b.list.filter(v=>!b.events.includes(v))
 b.list.length=0;b.list.push(...keep)
 for(const p of parts){
 const id=blockId(b.l,p.lo,p.hi)
 for(const v of p.a){v[9]=id;b.list.push(v)}
 clipFocus=id
 }
 return true
}
function moveBlock(b,to){
 const d=clamp(to,0,512-(b.end-b.start))-b.start
 if(Math.abs(d)<.00001)return
 snapshot()
 const id=blockId(b.l,b.start+d,b.end+d)
 for(const v of b.events){v[4]+=d;v[9]=id}
 clipFocus=id;clipCursor=b.start+d
 extendSong(b.end+d)
}
function extendSong(end){
 if(end>4*barEnd)barEnd=Math.min(128,Math.ceil(end/4))
 if(clipCursor<barStart*4)barStart=Math.floor(clipCursor/4)
 if($('first'))$('first').value=barStart+1
 if($('length'))$('length').value=barEnd-barStart
}
function copyBlock(b){
 clipCopy={notes:b.events.map(v=>v.slice()),start:b.start,length:b.end-b.start}
 clipCursor=b.end
}
function pasteBlock(l){
 if(!clipCopy||clipCursor+clipCopy.length>512.00001)return false
 snapshot()
 const id=blockId(l,clipCursor,clipCursor+clipCopy.length)
 for(const v of clipCopy.notes){
 const e=v.slice();e[4]+=clipCursor-clipCopy.start;e[9]=id;l.a.push(e)
 }
 clipFocus=id;extendSong(clipCursor+clipCopy.length)
 clipCursor+=clipCopy.length
 return true
}
function blockPanel(){draw84()}
function previewBlock(b,button){
 const same=listening?.button===button;stopListen();if(same)return
 wake();finish()
 const bus=ac.createGain();bus.connect(master);const sources=[],now=ac.currentTime+.04
 for(const e of b.events)if(!e[8])sources.push(sound(e,now+(e[4]-b.start)*B(),ac,bus,(e[7]??1)*b.l.vol,e[5]*B(),true))
 listening={bus,button,sources};listeningLabel='▶';button.textContent='■'
 setTimeout(()=>{if(listening?.bus===bus)stopListen()},(b.end-b.start)*B()*1000+150)
}

// Comp an archived phrase. Split the current performance at both edges without changing the source take.
function usePhrase(b){
 const l=b.l
 if(l.a===b.list)return
 snapshot()
 const next=[]
 for(const old of clipBlocks(l,l.a)){
 if(old.end<=b.start||old.start>=b.end){next.push(...old.events);continue}
 for(const [x,y] of [[old.start,b.start],[b.end,old.end]]){
 if(x>=y)continue
 const id=blockId(l,x,y)
 for(const v of old.events){
 const e=noteSlice(v,x,y,l.vocal)
 if(e){e[9]=id;next.push(e)}
 }
 }
 }
 clipFocus=blockId(l,b.start,b.end)
 for(const v of b.events){const e=v.slice();e[9]=clipFocus;next.push(e)}
 l.a=next;clipCursor=b.start;extendSong(b.end)
}
