// Monitor gain is local only. Exports and outgoing DJ/mic streams keep their level.
function volume74(){return clamp(prefs.output??1,0,1)}
function monitor74(ctx){
 if(ctx!==ac)return ctx.destination
 if(!ctx.jamOutput){const g=ctx.createGain();g.gain.value=volume74();g.connect(ctx.destination);ctx.jamOutput=g}
 return ctx.jamOutput
}
function slider74(k,label,min=0,max=1){
 const v=prefs[k]??1
 return '<label class=slider74>'+label+'<input type=range min='+min+' max='+max+' step=.05 value='+v+' oninput="pref(\''+k+'\',this)"><small>'+Math.round(v*100)+'%</small></label>'
}
function pref(k,b){
 prefs[k]=+b.value;b.nextSibling.textContent=Math.round(prefs[k]*100)+'%'
 localStorage.jamPrefs=JSON.stringify(prefs)
 if(k==='quality'){localStorage.qualityChosen='1';resize3()}
 if(ac?.jamOutput)ac.jamOutput.gain.setTargetAtTime(volume74(),ac.currentTime,.018)
 $('opening').volume=volume74()*prefs.music
 if(k==='env'&&localAmbient?.bus)localAmbient.bus.gain.value=prefs.env
 if(k==='street'&&!prefs.street)quietBand()
}
function sound74(){
 const keys=['output','music','street','friends','env'],labels=tr(['전체 소리','오프닝','NPC 공연','플레이어 · DJ 공유','환경음'],['Master','Opening','Buskers','Players · DJ radio','Ambience'])
 popup(tr('통합 사운드','Sound mixer'),keys.map((k,i)=>slider74(k,labels[i])).join('')+'<button onclick="toggleBuskers();sound74()">♫ '+(place===11?'DJ '+(clubMuted?'OFF':'ON'):'NPC '+(streetOn?'ON':'OFF'))+'</button> <button onclick="settings()">← '+tr('설정','Settings')+'</button>')
}
function fold74(flag=true){
 $('chat74').classList.toggle('fold',flag)
 $('chat74').classList.toggle('expanded76',!flag)
 if(flag)endChat()
 else requestAnimationFrame(()=>{$('recentChat').scrollTop=$('recentChat').scrollHeight})
 if(!flag){$('quickbtn').classList.remove('unread74');$('recentChat').scrollTop=$('recentChat').scrollHeight}
}
const paths74={
 orbitTab:'M4 14a8 8 0 1 0 16-4 8 8 0 1 0-16 4M5 11C-9 24 24 13 22 6Q21 4 18 5M18 2v3m-1.5-1.5h3',
 travel:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C3 9 3 0 9 4L12 9C22 9 21 0 15 4Z',
 streetSwitch:'M9 17V6l11-3v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 10l11-3',
 rideBtn:'M2 15l2 2 15-6 3-4M6 20h1m11-5h1M4 14l14-6',
 leapBtn:'M12 2l-4 4m4-4 4 4m-4-4v6M12 10a1.55 1.55 0 1 0 .01 0M4 8l5 6h6l5-6m-8 6v3l-5 3-3-1m8-2 5 3 3-1M7 23h10',
 pose74:'M12 3a2 2 0 1 0 .01 0M4 6l4 4h8l4-4m-8 4v5l-5 6m5-6 5 6',
 can48:'M6 11h10v10H6zM7 10l2-3h4l2 3m-4-3V4h2m4 0h1m2-2h1m-1 4h1',
 quickbtn:'M4 4h16v13H10l-6 4zM8 10h.1m4 0h.1m4 0h.1',
 micbtn:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v3',
 perform:'M3 5h18v14H3zM9 6v8m6-8v8M8 15v4m8-4v4',
 directTracks:'M3 5h11v3H3zm7 6h11v3H10zM3 17h14v3H3z',
 mapbtn:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6 2V5',
 bag74:'M4 9l2-4h12l2 4v11H4zM9 5V2h6v3M8 11v3h8v-3',
 inbox:'M2 5h20v14H2zM2 6l10 8L22 6',
 opts74:'M3 7h6m4 0h8M3 17h11m4 0h3M9 5h4v4H9zm5 10h4v4h-4z'
}
const movable74=['stick','quickbtn','micbtn','pose74','can48','rideBtn','leapBtn','perform','directTracks']
function icons74(){
 const names=tr(['이동','채팅','마이크','포즈','스프레이','보드','점프','악기','트랙','지도','가방','우편','설정','우주','이벤트','NPC 음악'],['Move','Chat','Mic','Pose','Spray','Board','Jump','Play','Tracks','Map','Bag','Mail','Settings','Orbit','Events','NPC music'])
 $('near74').textContent=tr('✎ 메시지 입력…','✎ Message…')
 $('chat74').dataset.empty=tr('아직 근처 대화가 없어요','No nearby messages yet')
 if(playing)names[7]=tr('접기','Close')
 if(place===3)names[9]=tr('비행','Fly')
 ;[...movable74,'mapbtn','bag74','inbox','opts74','orbitTab','travel','streetSwitch'].forEach((id,i)=>{
 const el=$(id);el.title=names[i];el.setAttribute('aria-label',names[i])
 if(i){const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="none" stroke="white" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" d="'+paths74[id]+'"/></svg>'
 el.style.setProperty('--glyph','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');el.classList.add('glyph74')}
 })
}
let editing74=null
function key74(){return 'controls74'+(innerWidth>innerHeight?'H':'V')}
function apply74(reset=false){
 const saved=reset?{}:get(key74())||{}
 for(const id of movable74){
 const el=$(id),v=saved[id];el.style.removeProperty('translate')
 if(!v||playing||place===3)continue
 const r=el.getBoundingClientRect()
 if(!r.width)continue
 el.style.translate=clamp(v[0]*innerWidth-r.width/2-r.left,4-r.left,innerWidth-r.right-4)+'px '+clamp(v[1]*innerHeight-r.height/2-r.top,4-r.top,innerHeight-r.bottom-4)+'px'
 }
}
function layout74(){
 closeBox();freeCursor();resetMove()
 const panel=document.createElement('div'),draft=get(key74())||{},key=key74()
 panel.id='layout74';document.body.append(panel);editing74=panel
 panel.innerHTML='<aside>'+tr('버튼을 끌어서 배치','Drag to arrange')+' <button id=reset74>↺</button><button id=cancel74>×</button><button class=accent id=save74>✓ '+tr('저장','Save')+'</button></aside>'
 function draw(reset){
 apply74(reset)
 panel.querySelectorAll('.drag74').forEach(b=>b.remove())
 for(const id of movable74){
 const e=$(id),r=e.getBoundingClientRect();if(!r.width)continue
 const b=document.createElement('button');b.className='drag74';b.textContent=e.title
 Object.assign(b.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'})
 panel.append(b)
 let dx,dy
 b.onpointerdown=t=>{b.setPointerCapture(t.pointerId);dx=t.clientX-b.offsetLeft;dy=t.clientY-b.offsetTop}
 b.onpointermove=t=>{
 if(!b.hasPointerCapture(t.pointerId))return
 const x=clamp(t.clientX-dx,4,innerWidth-r.width-4),y=clamp(t.clientY-dy,4,innerHeight-r.height-4)
 b.style.left=x+'px';b.style.top=y+'px';draft[id]=[(x+r.width/2)/innerWidth,(y+r.height/2)/innerHeight]
 }
 }
 }
 draw(false)
 $('reset74').onclick=()=>{for(const k in draft)delete draft[k];draw(true)}
 $('cancel74').onclick=()=>{editing74=null;panel.remove();apply74()}
 $('save74').onclick=()=>{localStorage[key]=JSON.stringify(draft);$('cancel74').click()}
}
addEventListener('resize',()=>{if(editing74&&editing74.isConnected)$('cancel74').click();requestAnimationFrame(()=>apply74())})
window.addEventListener('keydown',e=>{if(editing74){e.stopImmediatePropagation();if(e.key==='Escape')$('cancel74').click()}},true)
if(document.body.nodeType===1){
 icons74()
 new MutationObserver(()=>requestAnimationFrame(()=>apply74())).observe(document.body,{attributes:true,attributeFilter:['class']})
 requestAnimationFrame(()=>apply74())
}
let split74=innerWidth<650
addEventListener('resize',()=>{
 const compact=innerWidth<650
 if(compact===split74)return
 split74=compact
 const dock=$('keyDock'),track=layers[sel]
 if(!dock||$('deskBody')?.hidden)return
 releaseKeys();dock.replaceChildren();mountInsertKeys(track&&!track.vocal?sel:-1,dock)
})
$('recentChat').addEventListener('click',()=>{
 if(!$('chat74').classList.contains('expanded76'))fold74(false)
})
