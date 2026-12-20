// Keep original editable instances. Coalesce consecutive same-geometry stamps
// into ordered, tinted draws when the artist is not moving the pen.
let packed83=[],inkEpoch83=0,nextPack83=0,packJob83=false,packDirty83=true
const batchFor83=new WeakMap()
function unpack83(pair){
 const [m,source]=pair
 m.removeFromParent();m.dispose();m.material.dispose()
 for(const s of source){s.visible=true;batchFor83.delete(s)}
}
function detach83(s){
 const pair=batchFor83.get(s)
 if(!pair)return
 inkEpoch83++;packDirty83=true
 unpack83(pair);packed83.splice(packed83.indexOf(pair),1)
}
function invalidate83(){
 inkEpoch83++;packDirty83=true
 for(const pair of packed83)unpack83(pair)
 packed83=[]
}
function inkChanged83(){packDirty83=true}
async function pack83(){
 if(packJob83||!packDirty83||!live||!continent||spray48?.drawing||document.hidden||performance.now()<nextPack83)return
 const root=continent.parts.get(place)?.root
 if(!root)return
 packJob83=true;nextPack83=performance.now()+2200
 try{
 packDirty83=false
 const epoch=inkEpoch83,items=root.children.filter(m=>m.userData.ink&&m.visible).sort((a,b)=>a.renderOrder-b.renderOrder||a.id-b.id)
 // Unpack only when a late remote stroke must be inserted inside a batch.
 for(let j=0;j<items.length-1;j++){
 const m=items[j]
 if(m.userData.last83>items[j+1].renderOrder){
 const pair=packed83.find(entry=>entry[0]===m)
 if(pair)detach83(pair[1][0])
 return
 }
 }
 let tick=performance.now()
 for(let i=0;i<items.length;){
 const first=items[i],start=i
 let count=first.count;i++;if(first.userData.batch83)continue
 while(i<items.length&&!items[i].userData.batch83&&items[i].geometry===first.geometry&&count+items[i].count<=2048)count+=items[i++].count
 if(i-start<3)continue
 const sources=items.slice(start,i),mat=first.material.clone()
 mat.color.setHex(0xffffff)
 const m=new T.InstancedMesh(first.geometry,mat,count)
 m.userData.ink=true;m.userData.batch83=true;m.userData.last83=sources.at(-1).renderOrder;m.renderOrder=first.renderOrder
 let n=0
 for(const s of sources){
 m.instanceMatrix.array.set(s.instanceMatrix.array.subarray(0,s.count*16),n*16)
 for(let j=0;j<s.count;j++)m.setColorAt(n++,s.material.color)
 s.visible=false
 }
 m.computeBoundingSphere();root.add(m);const pair=[m,sources];packed83.push(pair);for(const src of sources)batchFor83.set(src,pair)
 if(performance.now()-tick>=3){
 await yieldInk82()
 if(epoch!==inkEpoch83||root!==continent?.parts.get(place)?.root)return
 if(spray48?.drawing){packDirty83=true;return}
 tick=performance.now()
 }
 }
 }finally{packJob83=false}
}
setInterval(pack83,950)
let pending83=null,saveJob83=0
function storeLater83(start){
 if(!window.indexedDB?.open)return storeMarks(start)
 pending83=Math.min(pending83??start,start)
 clearTimeout(saveJob83)
 saveJob83=setTimeout(flushLocal83,90)
}
function flushLocal83(force=false){
 if(pending83==null)return
 if(spray48?.drawing&&!force){saveJob83=setTimeout(flushLocal83,90);return}
 const i=pending83;pending83=null;clearTimeout(saveJob83);storeMarks(i)
}
function blockList83(){return me.muted83??={}}
function blocked83(id,bit){return !!(me.muted83?.[id]?.flags&bit)}
function blocks83(){
 const list=new Map()
 for(const [id,val] of Object.entries(blockList83()))list.set(id,val.name)
 for(const [id,a] of peers)list.set(id,a.p.name)
 for(const layer of guestArt.values())if(layer.author&&layer.artist)list.set(layer.author,layer.artist)
 popup(tr('그림 · 마이크 차단','Hide art · mute voice'),'<p>'+tr('주변 플레이어와 근처 그림의 작가가 표시돼. 다시 누르면 해제돼.','Nearby players and artists. Press again to undo.')+'</p><div id=blockList83></div>')
 for(const [id,name] of list){
 if(!/^[a-f0-9]{16}$/.test(id))continue
 const div=document.createElement('div');div.className='row';div.textContent=name
 for(const [label,bit] of [[tr('그림','Art'),1],[tr('마이크','Mic'),2]]){
 const b=document.createElement('button')
 b.textContent=label+' '+(blocked83(id,bit)?tr('차단됨','Blocked'):tr('허용','On'))
 b.onclick=()=>{
 const flags=(blockList83()[id]?.flags||0)^bit
 if(flags)me.muted83[id]={name,flags};else delete me.muted83[id]
 if(bit===2&&flags&2&&links.has(id))endLink(id)
 if(bit===1){
 invalidate83()
 for(const layer of guestArt.values())if(layer.author===id)for(const m of layer.meshes.values())m.visible=!(flags&1)
 }
 keep();blocks83()
 };div.append(b)
 }
 $('blockList83').append(div)
 }
 if(!list.size)$('blockList83').textContent=tr('주변 플레이어가 없어.','No players nearby.')
}
