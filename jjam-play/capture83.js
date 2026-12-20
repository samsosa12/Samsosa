// Video chunks use their own store. Preserve unfinished captures across reloads.
let rec83=null,snap83=false,clipsDb83,saveUrl83,exitAfter83=false
function settings83(){
 return '<div class=row><button onclick="blocks83()">'+tr('그림 · 마이크 차단','Hide art · mute voice')+'</button><button onclick="clips83()">'+tr('녹화 보관함','Recordings')+'</button><button onclick="full88()">'+tr('전체화면 전환','Toggle fullscreen')+'</button><button onclick="exit83()">'+tr('게임 종료','Exit game')+'</button></div>'
}
async function db83(){
 return clipsDb83??=new Promise((resolve,reject)=>{
 const r=indexedDB.open('JJAM-clips-1',1)
 r.onupgradeneeded=()=>{r.result.createObjectStore('parts');r.result.createObjectStore('meta')}
 r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
 })
}
async function tx83(fn){
 const db=await db83()
 return new Promise((resolve,reject)=>{
 const tx=db.transaction(['parts','meta'],'readwrite')
 tx.onabort=()=>reject(tx.error)
 const q=fn(tx.objectStore('parts'),tx.objectStore('meta'))
 tx.oncomplete=()=>resolve(q?.result)
 })
}
function confirm83(title,subtitle,fn){
 freeCursor()
 popup(title,'<p>'+subtitle+'</p><div class=row><button onclick="closeBox()">'+tr('아니오','No')+'</button><button id=yes83 class=accent>'+tr('예','Yes')+'</button></div>')
 $('yes83').onclick=()=>{closeBox();fn()}
}
function photo83(){
 if(!ren?.domElement?.toBlob)return toast(tr('화면 캡처를 지원하지 않아','Capture unavailable'))
 snap83=true
}
function captureFrame83(){
 if(!snap83)return
 snap83=false
 ren.domElement.toBlob(blob=>blob?deliver83(blob,'JJAM-'+Date.now()+'.png'):toast(tr('캡처 실패','Capture failed')),'image/png')
}
function video83(){
 if(rec83){if(rec83.rec.state!=='inactive')rec83.rec.stop();return}
 if(!window.MediaRecorder||!ren?.domElement?.captureStream)return toast(tr('이 환경은 영상 녹화를 지원하지 않아','Video recording unavailable'))
 confirm83(tr('영상 녹화를 시작할까요?','Start recording?'),tr('게임 장면과 게임에서 들리는 소리가 녹화돼. 주변 음성이 포함될 수 있어. 다른 사람의 동의를 받아 줘. 채팅과 조작 버튼은 영상에 나오지 않아.','Records the 3D scene and audible game audio, including nearby voices. Get permission first. Chat and controls are excluded.'),startClip83)
}
async function startClip83(){
 if(rec83)return
 let stream,out
 try{
 wake();stream=ren.domElement.captureStream(30)
 out=ac.createMediaStreamDestination();monitor74(ac).connect(out)
 stream.addTrack(out.stream.getAudioTracks()[0])
 const mimeType=['video/webm;codecs=vp8,opus','video/webm','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].find(s=>MediaRecorder.isTypeSupported(s))
 const rec=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:4200000})
 const meta={id:Date.now(),owner:slot,type:rec.mimeType,done:false,count:0}
 const job=rec83={rec,meta,stream,out,writes:Promise.resolve(),failed:[],error:false}
 rec.ondataavailable=e=>{
 if(!e.data.size)return
 const i=meta.count++,part=e.data
 meta.type=part.type||meta.type
 const label={...meta}
 job.writes=job.writes.then(()=>tx83((p,m)=>{p.put(part,[label.id,i]);m.put(label,label.id)})).catch(()=>{
 job.failed.push([i,part]);if(rec.state!=='inactive')rec.stop()
 })
 }
 rec.onerror=()=>{job.error=true}
 rec.onstop=async()=>{
 stream.getTracks().forEach(x=>x.stop());monitor74(ac).disconnect(out)
 $('video83').classList.remove('on')
 await job.writes
 rec83=null
 try{
 if(!meta.count)throw Error()
 if(!job.failed.length){
 meta.done=!job.error;await tx83((p,m)=>m.put(meta,meta.id))
 }else toast(tr('기기 저장 공간이 부족해. 지금 파일로 저장해 줘.','Storage full. Export the file now.'))
 await export83(meta,job.failed)
 }catch{toast(tr('녹화 파일을 확인해 줘 · 설정 → 녹화 보관함','Check Settings → Recordings'))}
 }
 rec.start(1500);$('video83').classList.add('on')
 toast(tr('녹화 중 · 빨간 버튼으로 종료','Recording · red button to stop'))
 }catch(e){
 rec83=null;stream?.getTracks().forEach(t=>t.stop());if(out)monitor74(ac).disconnect(out)
 toast(tr('영상 녹화를 시작하지 못했어','Could not start recording'))
 }
}
const range83=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])
async function export83(meta,failed=[]){
 const chunks=meta.count===failed.length?[]:await tx83(p=>p.getAll(range83(meta.id)))
 for(const [i,b] of failed)chunks[i]=b
 if(!chunks.length)throw Error()
 const type=meta.type?.split(';')[0]||'video/webm'
 deliver83(new Blob(chunks,{type}),'JJAM-'+meta.id+(type.includes('mp4')?'.mp4':'.webm'),!failed.length&&meta.done)
}
function deliver83(blob,name,stored=false){
 freeCursor()
 if(saveUrl83)URL.revokeObjectURL(saveUrl83)
 saveUrl83=URL.createObjectURL(blob)
 popup(stored?tr('녹화 보관함에 저장했어','Saved in Recordings'):tr('파일 저장','Export'),'<p>'+name+' · '+(blob.size/1048576).toFixed(1)+' MB</p><div class=row><button id=write83 class=accent>'+tr('파일 저장','Save file')+'</button><button id=share83>'+tr('공유 · 사진에 저장','Share · Save to Photos')+'</button></div><p id=status83></p>')
 const file=new File([blob],name,{type:blob.type})
 const status=$('status83')
 $('share83').hidden=!navigator.canShare?.({files:[file]})
 $('share83').onclick=async()=>{try{await navigator.share({files:[file]});status.textContent=tr('공유 창을 닫았어. 저장한 앱을 확인해 줘.','Check the destination app.')}catch{}}
 $('write83').onclick=async()=>{
 try{
 if(window.showSaveFilePicker){
 const handle=await showSaveFilePicker({suggestedName:name})
 const out=await handle.createWritable();await out.write(blob);await out.close()
 status.textContent=tr('파일이 저장됐어','File saved')
 }else{
 const a=document.createElement('a');a.href=saveUrl83;a.download=name;a.click()
 status.textContent=tr('다운로드를 요청했어. 파일 앱을 확인해 줘.','Download requested. Check your files.')
 }
 }catch(e){if(e.name!=='AbortError')status.textContent=tr('다시 시도해 줘','Try again')}
 }
 if(exitAfter83){exitAfter83=false;const b=document.createElement('button');b.textContent=tr('게임 종료','Exit game');b.onclick=finishExit83;status.after(b)}
}
async function clips83(){
 try{
 const rows=await tx83((p,m)=>m.getAll())
 popup(tr('녹화 보관함','Recordings'),'<small>'+tr('이 기기에 저장돼. 강제 종료된 영상은 일부만 남거나 재생이 어려울 수 있어.','On this device. Interrupted videos may be incomplete or unplayable.')+'</small><div id=clips83></div>')
 for(const r of rows.reverse().filter(r=>r.owner===slot)){
 const row=document.createElement('p')
 row.textContent=new Date(r.id).toLocaleString()+' '+(r.done?'':' · '+tr('미완료','Incomplete'))
 for(const [name,action] of [['↓',()=>export83(r)],[tr('삭제','Delete'),async()=>{if(r.id!==rec83?.meta.id&&await ask97(tr('이 영상을 삭제할까?','Delete video?'))){await tx83((p,m)=>{p.delete(range83(r.id));m.delete(r.id)});row.remove()}}]]){
 const b=document.createElement('button');b.textContent=name;b.onclick=action;row.append(b)
 }
 $('clips83').append(row)
 }
 }catch{toast(tr('녹화 보관함을 열 수 없어','Recordings unavailable'))}
}
function exit83(){
 confirm83(tr('JJ:AM을 종료하시겠습니까?','Exit JJ:AM?'),tr('진행 상황을 저장하고 첫 화면으로 돌아가.','Save progress and return to the title.'),()=>{if(rec83){exitAfter83=true;video83()}else finishExit83()})
}
async function finishExit83(){
 try{
 bankFlow();if(recording)finish();persistSong();leaveWall();flushLocal83(true)
 const deadline=Date.now()+11000
 while(wallState?.saved.pending.length){
 if(Date.now()>=deadline||wallState.retry>Date.now())throw Error()
 if(wallState.writing)await new Promise(resolve=>setTimeout(resolve,80))
 else await flushWalls()
 }
 if(live&&!switched){me.lastSpot=[place,px,pz,yaw,pitch,heading,altitude,ground,...frame.toArray()];saveMe();await api('save',{data:me})}
 allowExit88=true;window.location.reload()
 }catch{toast(tr('저장 확인 중 · 잠시 후 다시 종료해 줘','Save pending. Retry shortly.'))}
}
window.addEventListener('beforeunload',e=>{if(!allowExit88&&(rec83||live&&!switched&&!leaving)){e.preventDefault();e.returnValue=''}})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec83?.rec.state==='recording')rec83.rec.requestData()})
